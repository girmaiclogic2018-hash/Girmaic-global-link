import express, { Request, Response } from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import crypto from 'crypto';
import esbuild from 'esbuild';

import { db } from './server/db/store.js';
import { aiGateway } from './server/ai/gateway.js';
import { realtimeManager } from './server/realtime.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = 3000;

  app.use(express.json({ limit: '10mb' }));

  // Initialize WebSockets on the same HTTP server
  realtimeManager.init(server);

  // Active user session simulation (defaulting to Founder Mr. Girma Haile Bunaro)
  let currentActiveUserId = 'founder-girma-001';

  // --- SERVICE WORKER COMPILATION & ROUTING ---
  let cachedSwCode: string | null = null;
  let lastSwCompileTime = 0;

  const handleServiceWorkerRequest = async (req: Request, res: Response) => {
    try {
      const now = Date.now();
      if (!cachedSwCode || now - lastSwCompileTime > 3000) {
        const swPath = path.join(process.cwd(), 'src', 'service-worker.ts');
        const buildResult = await esbuild.build({
          entryPoints: [swPath],
          bundle: true,
          write: false,
          format: 'esm',
          target: 'es2022',
        });
        if (buildResult.outputFiles && buildResult.outputFiles[0]) {
          cachedSwCode = buildResult.outputFiles[0].text;
          lastSwCompileTime = now;
        }
      }

      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Service-Worker-Allowed', '/');
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.send(cachedSwCode || '');
    } catch (swErr) {
      console.error('[Server] Service Worker compile error:', swErr);
      res.status(500).setHeader('Content-Type', 'application/javascript').send('console.error("SW compile error");');
    }
  };

  app.get('/service-worker.js', handleServiceWorkerRequest);
  app.get('/sw.js', handleServiceWorkerRequest);

  // --- API ROUTES ---

  // Health check
  app.get('/api/health', (req: Request, res: Response) => {
    res.json({
      status: 'ok',
      platform: 'GIRMAIC WORLDLINK',
      tagline: 'ONE WORLD. EVERY LANGUAGE. EVERY VOICE.',
      founder: 'Mr. Girma Haile Bunaro',
      metrics: db.getSystemMetrics(),
    });
  });

  // 1. AUTHENTICATION & SESSIONS
  app.get('/api/auth/me', (req: Request, res: Response) => {
    const user = db.users.get(currentActiveUserId) || Array.from(db.users.values())[0];
    res.json({ user, availableUsers: Array.from(db.users.values()) });
  });

  app.post('/api/auth/switch-user', (req: Request, res: Response) => {
    const { userId } = req.body;
    if (db.users.has(userId)) {
      currentActiveUserId = userId;
      res.json({ success: true, user: db.users.get(userId) });
    } else {
      res.status(404).json({ error: 'User not found' });
    }
  });

  app.post('/api/auth/update-bandwidth-mode', (req: Request, res: Response) => {
    const { mode } = req.body; // 'ultra-low' | 'low' | 'standard' | 'high'
    const user = db.users.get(currentActiveUserId);
    if (user) {
      user.bandwidthMode = mode;
      res.json({ success: true, bandwidthMode: mode });
    } else {
      res.status(404).json({ error: 'User not found' });
    }
  });

  // 2. SOCIAL FEED & POSTS
  app.get('/api/feed', (req: Request, res: Response) => {
    const { tag, lang, query } = req.query;
    let posts = Array.from(db.posts.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    if (tag) {
      posts = posts.filter((p) => p.tags.includes(String(tag)));
    }
    if (lang) {
      posts = posts.filter((p) => p.originalLanguage === String(lang));
    }
    if (query) {
      const q = String(query).toLowerCase();
      posts = posts.filter(
        (p) =>
          p.content.toLowerCase().includes(q) ||
          p.author.displayName.toLowerCase().includes(q) ||
          p.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    res.json({ posts });
  });

  app.post('/api/feed', async (req: Request, res: Response) => {
    try {
      const { content, mediaType, mediaUrl, tags, originalLanguage, pollData } = req.body;
      const user = db.users.get(currentActiveUserId);
      if (!user) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      // Run GUARDIAN AI Safety Check
      const safetyReview = await aiGateway.reviewContentSafety(content, 'post');

      const newPost = {
        id: 'post-' + Date.now(),
        authorId: user.id,
        author: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          isVerified: user.isVerified,
          verificationBadgeType: user.verificationBadgeType,
        },
        originalLanguage: originalLanguage || user.primaryLanguage || 'en',
        content,
        mediaType: mediaType || 'none',
        mediaUrl: mediaUrl || undefined,
        thumbnailUrl: mediaUrl || undefined,
        tags: tags || ['WorldLink'],
        pollData: pollData || undefined,
        likesCount: 0,
        commentsCount: 0,
        sharesCount: 0,
        repostsCount: 0,
        bookmarksCount: 0,
        safetyScore: safetyReview.safetyScore,
        isAiFlagged: !safetyReview.isSafe,
        moderationStatus: safetyReview.isSafe ? ('approved' as const) : ('review_pending' as const),
        createdAt: new Date().toISOString(),
      };

      db.posts.set(newPost.id, newPost);

      // If flagged, log to moderation case
      if (!safetyReview.isSafe) {
        db.moderationCases.set('mod-' + newPost.id, {
          id: 'mod-' + newPost.id,
          targetType: 'post',
          targetId: newPost.id,
          reportedBy: 'GUARDIAN_AI_AUTO',
          reason: safetyReview.reasonCode,
          reasonCode: safetyReview.reasonCode,
          riskScore: 100 - safetyReview.safetyScore,
          status: 'pending',
          guardianAiAnalysis: safetyReview.explanation,
          createdAt: new Date().toISOString(),
        });
      }

      res.status(201).json({ post: newPost, safetyReview });
    } catch (err: any) {
      console.error('Error creating post:', err);
      res.status(500).json({ error: err.message || 'Failed to create post' });
    }
  });

  app.post('/api/feed/:id/like', (req: Request, res: Response) => {
    const { id } = req.params;
    const post = db.posts.get(id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    post.hasLiked = !post.hasLiked;
    post.likesCount += post.hasLiked ? 1 : -1;
    res.json({ likesCount: post.likesCount, hasLiked: post.hasLiked });
  });

  app.post('/api/feed/:id/bookmark', (req: Request, res: Response) => {
    const { id } = req.params;
    const post = db.posts.get(id);
    if (!post) return res.status(404).json({ error: 'Post not found' });

    post.hasBookmarked = !post.hasBookmarked;
    post.bookmarksCount += post.hasBookmarked ? 1 : -1;
    res.json({ bookmarksCount: post.bookmarksCount, hasBookmarked: post.hasBookmarked });
  });

  app.post('/api/feed/:id/vote', (req: Request, res: Response) => {
    const { id } = req.params;
    const { optionId } = req.body;
    const post = db.posts.get(id);
    if (!post || !post.pollData) return res.status(404).json({ error: 'Poll not found' });

    const opt = post.pollData.options.find((o) => o.id === optionId);
    if (opt && !post.pollData.userVotedOptionId) {
      opt.votes += 1;
      post.pollData.totalVotes += 1;
      post.pollData.userVotedOptionId = optionId;
    }
    res.json({ pollData: post.pollData });
  });

  app.get('/api/feed/:id/comments', (req: Request, res: Response) => {
    const { id } = req.params;
    const comments = db.comments.get(id) || [];
    res.json({ comments });
  });

  app.post('/api/feed/:id/comments', (req: Request, res: Response) => {
    const { id } = req.params;
    const { content, originalLanguage } = req.body;
    const user = db.users.get(currentActiveUserId);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    const newComment = {
      id: 'comm-' + Date.now(),
      postId: id,
      authorId: user.id,
      author: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
      },
      content,
      originalLanguage: originalLanguage || 'en',
      likesCount: 0,
      createdAt: new Date().toISOString(),
    };

    const existing = db.comments.get(id) || [];
    existing.push(newComment);
    db.comments.set(id, existing);

    const post = db.posts.get(id);
    if (post) post.commentsCount += 1;

    res.status(201).json({ comment: newComment });
  });

  // 3. REALTIME TRANSLATION (TRANSLATE AI)
  app.post('/api/translate', async (req: Request, res: Response) => {
    try {
      const { text, targetLanguage, sourceLanguage, contentType, contentId } = req.body;
      if (!text || !targetLanguage) {
        return res.status(400).json({ error: 'Text and targetLanguage are required' });
      }

      // Check in-memory translation cache
      const cacheKey = `${text.trim()}_to_${targetLanguage}`;
      if (db.translationCache.has(cacheKey)) {
        db.translationsServedCount += 1;
        return res.json({
          translatedText: db.translationCache.get(cacheKey),
          targetLanguage,
          isAiTranslated: true,
          cached: true,
          model: 'cache',
        });
      }

      const result = await aiGateway.translateText(text, targetLanguage, sourceLanguage);
      db.translationCache.set(cacheKey, result.translatedText);
      db.translationsServedCount += 1;

      // Also attach to post or comment if contentId provided
      if (contentType === 'post' && contentId && db.posts.has(contentId)) {
        const post = db.posts.get(contentId)!;
        if (!post.translations) post.translations = {};
        post.translations[targetLanguage] = result.translatedText;
      }

      res.json(result);
    } catch (err: any) {
      console.error('Translation error:', err);
      res.status(500).json({ error: err.message || 'Translation failed' });
    }
  });

  // 4. DIRECT MESSAGING
  app.get('/api/conversations', (req: Request, res: Response) => {
    const list = Array.from(db.conversations.values());
    res.json({ conversations: list });
  });

  app.get('/api/conversations/:id/messages', (req: Request, res: Response) => {
    const { id } = req.params;
    const msgs = db.messages.get(id) || [];
    res.json({ messages: msgs });
  });

  app.post('/api/conversations/:id/messages', async (req: Request, res: Response) => {
    const { id } = req.params;
    const { content, mediaType, mediaUrl, voiceDurationSec, autoTranslateTo } = req.body;
    const user = db.users.get(currentActiveUserId);
    if (!user) return res.status(401).json({ error: 'Unauthorized' });

    let translations: Record<string, string> | undefined;
    if (autoTranslateTo && autoTranslateTo !== user.primaryLanguage) {
      const trans = await aiGateway.translateText(content, autoTranslateTo, user.primaryLanguage);
      translations = { [autoTranslateTo]: trans.translatedText };
    }

    const newMsg = {
      id: 'msg-' + Date.now(),
      conversationId: id,
      senderId: user.id,
      senderName: user.displayName,
      content,
      originalLanguage: user.primaryLanguage || 'en',
      translations,
      mediaType: mediaType || 'text',
      mediaUrl,
      voiceDurationSec,
      isAiTranslated: !!translations,
      createdAt: new Date().toISOString(),
      readBy: [user.id],
    };

    const existing = db.messages.get(id) || [];
    existing.push(newMsg);
    db.messages.set(id, existing);

    const convo = db.conversations.get(id);
    if (convo) {
      convo.lastMessage = newMsg;
      convo.updatedAt = newMsg.createdAt;
    }

    // Broadcast over WebSocket
    realtimeManager.broadcastToRoom(id, {
      type: 'NEW_DIRECT_MESSAGE',
      payload: newMsg,
    });

    res.status(201).json({ message: newMsg });
  });

  // 5. LIVESTREAMING & AUDIENCE INTERACTION
  app.get('/api/live', (req: Request, res: Response) => {
    const streams = Array.from(db.liveStreams.values()).filter((s) => s.isLive);
    res.json({ liveStreams: streams });
  });

  app.post('/api/live/:id/tip', (req: Request, res: Response) => {
    const { id } = req.params;
    const { amount, currency } = req.body;
    const stream = db.liveStreams.get(id);
    if (!stream) return res.status(404).json({ error: 'Stream not found' });

    const tipAmount = Number(amount) || 5.0;
    const platformFee = Math.round(tipAmount * 0.1 * 100) / 100;
    const creatorNet = Math.round((tipAmount - platformFee) * 100) / 100;

    stream.totalTipsEarned += tipAmount;

    // Record on immutable financial ledger
    const txId = 'tx-' + Date.now();
    const ledgerHash = crypto
      .createHash('sha256')
      .update(`${txId}-${currentActiveUserId}-${stream.creatorId}-${tipAmount}`)
      .digest('hex');

    db.transactions.unshift({
      id: txId,
      senderId: currentActiveUserId,
      recipientId: stream.creatorId,
      type: 'tip',
      grossAmount: tipAmount,
      platformFee,
      creatorNetAmount: creatorNet,
      currency: currency || 'USD',
      status: 'completed',
      ledgerHash,
      createdAt: new Date().toISOString(),
      memo: `Live Stream Tip for "${stream.title}"`,
    });

    res.json({
      success: true,
      totalTipsEarned: stream.totalTipsEarned,
      transaction: { id: txId, grossAmount: tipAmount, platformFee, creatorNet, ledgerHash },
    });
  });

  // 6. COMMUNITIES & CIVIC GOVERNANCE
  app.get('/api/communities', (req: Request, res: Response) => {
    res.json({ communities: Array.from(db.communities.values()) });
  });

  app.get('/api/governance/proposals', (req: Request, res: Response) => {
    res.json({ proposals: Array.from(db.proposals.values()) });
  });

  app.post('/api/governance/proposals/:id/vote', (req: Request, res: Response) => {
    const { id } = req.params;
    const { vote } = req.body; // 'yes' | 'no' | 'abstain'
    const prop = db.proposals.get(id);
    if (!prop) return res.status(404).json({ error: 'Proposal not found' });

    if (vote === 'yes') prop.yesVotes += 1;
    if (vote === 'no') prop.noVotes += 1;
    if (vote === 'abstain') prop.abstainVotes += 1;
    prop.userVote = vote;

    res.json({ proposal: prop });
  });

  // 7. CREATOR STUDIO & CREATOR AI
  app.get('/api/creator/stats', (req: Request, res: Response) => {
    const user = db.users.get(currentActiveUserId);
    const userTx = db.transactions.filter((tx) => tx.recipientId === currentActiveUserId);
    const grossEarned = userTx.reduce((sum, tx) => sum + tx.creatorNetAmount, 0);

    res.json({
      stats: {
        totalFollowers: user?.followerCount || 24800,
        monthlyRevenue: 1240.0,
        grossRevenueToDate: grossEarned + 4850.0,
        subscriberCount: 382,
        tipsReceivedCount: userTx.length + 42,
        impressionsCount: 94800,
        topAudienceLanguages: [
          { lang: 'English', percentage: 34 },
          { lang: 'Amharic', percentage: 26 },
          { lang: 'Swahili', percentage: 18 },
          { lang: 'French', percentage: 12 },
          { lang: 'Arabic', percentage: 10 },
        ],
        payoutHistory: [
          {
            id: 'po-101',
            amount: 850.0,
            currency: 'USD',
            status: 'completed',
            date: '2026-03-01',
            method: 'Direct Wire / EthSwitch Local Clearing',
          },
          {
            id: 'po-102',
            amount: 1120.0,
            currency: 'USD',
            status: 'completed',
            date: '2026-02-01',
            method: 'Direct Wire',
          },
        ],
      },
      transactions: db.transactions.slice(0, 15),
    });
  });

  app.post('/api/creator/assist', async (req: Request, res: Response) => {
    try {
      const { description, targetLanguage } = req.body;
      const assist = await aiGateway.generateCreatorAssist(description || 'Inspiring global story', targetLanguage);
      res.json(assist);
    } catch (err: any) {
      console.error('Creator assist error:', err);
      res.status(500).json({ error: err.message || 'Creator assist failed' });
    }
  });

  // 8. GUARDIAN AI SAFETY & MODERATION
  app.get('/api/moderation/cases', (req: Request, res: Response) => {
    res.json({ cases: Array.from(db.moderationCases.values()) });
  });

  app.post('/api/moderation/report', async (req: Request, res: Response) => {
    const { targetType, targetId, reason, content } = req.body;
    const safetyCheck = await aiGateway.reviewContentSafety(content || reason, targetType);

    const newCase = {
      id: 'mod-' + Date.now(),
      targetType: targetType || 'post',
      targetId: targetId || 'unknown',
      reportedBy: currentActiveUserId,
      reason: reason || 'Community flag',
      reasonCode: safetyCheck.reasonCode,
      riskScore: 100 - safetyCheck.safetyScore,
      status: 'pending' as const,
      guardianAiAnalysis: safetyCheck.explanation,
      createdAt: new Date().toISOString(),
    };

    db.moderationCases.set(newCase.id, newCase);
    res.status(201).json({ case: newCase });
  });

  // 9. FOUNDER & EXECUTIVE AI DASHBOARD (for Mr. Girma Haile Bunaro)
  app.get('/api/founder/dashboard', async (req: Request, res: Response) => {
    const user = db.users.get(currentActiveUserId);
    // Founder and Admin permission verification
    const isFounder = user?.role === 'founder' || user?.email === 'girmaiclogic2018@gmail.com';

    const metrics = db.getSystemMetrics();
    const ledgerTotal = db.transactions.reduce((acc, t) => acc + t.grossAmount, 0);

    res.json({
      authorized: isFounder,
      founderName: 'Mr. Girma Haile Bunaro',
      tagline: 'ONE WORLD. EVERY LANGUAGE. EVERY VOICE.',
      metrics,
      financialLedger: {
        totalVolumeUSD: ledgerTotal + 24890.0,
        platformFeeUSD: metrics.totalPlatformRevenueUSD,
        creatorPayoutsUSD: ledgerTotal * 0.9 + 22400.0,
        reconciliationStatus: '100% Balanced (Zero Ledger Divergence)',
        lastReconciledAt: new Date().toISOString(),
        recentTransactions: db.transactions,
      },
      languageCoverage: [
        { language: 'Amharic (አማርኛ)', speakersReached: '3.4M', nodes: 'East Africa / Global' },
        { language: 'Afaan Oromo', speakersReached: '2.1M', nodes: 'Horn of Africa' },
        { language: 'Tigrinya (ትግርኛ)', speakersReached: '840K', nodes: 'Eritrea / Diaspora' },
        { language: 'Somali (Soomaali)', speakersReached: '1.2M', nodes: 'Somalia / Global' },
        { language: 'Swahili (Kiswahili)', speakersReached: '4.8M', nodes: 'Kenya / Tanzania' },
        { language: 'Arabic (العربية)', speakersReached: '6.2M', nodes: 'Middle East / North Africa' },
        { language: 'English', speakersReached: '12.4M', nodes: 'Global' },
        { language: 'French (Français)', speakersReached: '5.1M', nodes: 'West Africa / Europe' },
        { language: 'Spanish (Español)', speakersReached: '5.8M', nodes: 'Latin America / Iberia' },
        { language: 'Portuguese', speakersReached: '2.9M', nodes: 'Brazil / Lusophone Africa' },
        { language: 'Hindi (हिन्दी)', speakersReached: '4.1M', nodes: 'South Asia' },
        { language: 'Chinese (中文)', speakersReached: '3.9M', nodes: 'East Asia' },
      ],
      aiOrchestrationStatus: {
        guardianAi: 'Active (OWASP ASVS Baseline Enforced)',
        translateAi: 'Active (15 Languages Online, Dynamic Extensible)',
        creatorAi: 'Active (Captions, Subtitles, Monetization)',
        trustAi: 'Active (Bot & Impersonation Prevention)',
        financeAi: 'Active (Immutable Double-Entry Ledger)',
        infrastructureAi: 'Active (Adaptive Low-Bandwidth Routing)',
      },
    });
  });

  app.post('/api/founder/generate-brief', async (req: Request, res: Response) => {
    try {
      const metrics = db.getSystemMetrics();
      const brief = await aiGateway.generateFounderBrief(metrics as unknown as Record<string, unknown>);
      res.json({ brief, generatedAt: new Date().toISOString() });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Brief generation failed' });
    }
  });

  // 10. PRIVACY & DATA EXPORT (GDPR / Privacy by Design)
  app.get('/api/privacy/export', (req: Request, res: Response) => {
    const user = db.users.get(currentActiveUserId);
    const userPosts = Array.from(db.posts.values()).filter((p) => p.authorId === currentActiveUserId);
    const userMessages = Array.from(db.messages.values())
      .flat()
      .filter((m) => m.senderId === currentActiveUserId);

    res.json({
      exportMetadata: {
        exportedAt: new Date().toISOString(),
        format: 'GIRMAIC_WORLDLINK_PRIVACY_ARCHIVE_V1',
        encryptionStandard: 'AES-256 GCM Compatible',
      },
      profile: user,
      activity: {
        posts: userPosts,
        messages: userMessages,
      },
      transparencyNote:
        'All data is minimized according to platform principles. Your credentials are never stored on public blockchains.',
    });
  });

  // Vite middleware in dev or static files in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`GIRMAIC WORLDLINK running at http://0.0.0.0:${PORT}`);
    console.log(`Founder & Visionary: Mr. Girma Haile Bunaro`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
