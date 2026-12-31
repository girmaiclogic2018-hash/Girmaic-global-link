/// <reference lib="webworker" />

import {
  getAllDraftsFromIndexedDB,
  deleteDraftFromIndexedDB,
  saveDraftToIndexedDB,
  type PostDraft,
} from './utils/offlineStorage';

// Service Worker for GIRMAIC WORLDLINK PWA
// Pre-caches application shell, CSS, and critical images.
// Implements a Fetch event listener serving stale-while-revalidate for network-first API requests.
// Intercepts image requests: when bandwidthMode is 'low', dynamically serves a compressed
// low-resolution version from cache, or applies a standard compression transformation.
// Listens for 'sync' events and background messages to iterate through offline drafts stored
// in IndexedDB using the existing utility and flush them via POST requests, notifying UI on conclusion.

export type {};
declare const self: ServiceWorkerGlobalScope;

const STATIC_CACHE = 'worldlink-static-v8';
const API_CACHE = 'worldlink-api-v8';
const COMPRESSED_IMAGE_CACHE = 'worldlink-compressed-images-v8';

const PRIVATE_API_PREFIXES = [
  '/api/auth',
  '/api/ai',
  '/api/contact',
  '/api/contacts',
  '/api/calls',
  '/api/meetings',
  '/api/founder',
  '/api/privacy',
  '/api/conversations',
  '/api/creator',
  '/api/moderation',
  '/api/notifications',
];

function isPrivateApiRequest(request: Request, url: URL): boolean {
  if (request.headers.has('Authorization')) return true;
  return PRIVATE_API_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
}

// -----------------------------------------------------------------------------
// 1. PRE-CACHE MANIFEST
// -----------------------------------------------------------------------------
const APP_SHELL = [
  '/',
  '/index.html',
  '/manifest.json',
];

const CRITICAL_CSS: string[] = [];

const CRITICAL_IMAGES = [
  '/girmaic-logo.png',
  '/girmaic-logo.jpg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/founder-emblem.jpg',
  '/worldlink-2027-hero.jpg',
  '/habesha-tibeb-banner.jpg',
];

const PRECACHE_ASSETS = [
  ...APP_SHELL,
  ...CRITICAL_CSS,
  ...CRITICAL_IMAGES,
];

// -----------------------------------------------------------------------------
// 2. STATE & PERSISTENCE FOR BANDWIDTH MODE
// -----------------------------------------------------------------------------
const DB_NAME = 'worldlink-offline-db';
const DRAFTS_STORE = 'drafts';

// Internal Service Worker state for bandwidth mode ('standard', 'low', 'ultra-low', 'high')
let bandwidthModeState: string = 'standard';

function openSwDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(DRAFTS_STORE)) {
        db.createObjectStore(DRAFTS_STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getSavedBandwidthMode(): Promise<string> {
  try {
    const db = await openSwDB();
    return new Promise((resolve) => {
      const tx = db.transaction(DRAFTS_STORE, 'readonly');
      const store = tx.objectStore(DRAFTS_STORE);
      const req = store.get('setting-bandwidth-mode');
      req.onsuccess = () => resolve(req.result?.value || 'standard');
      req.onerror = () => resolve('standard');
      tx.oncomplete = () => db.close();
    });
  } catch {
    return 'standard';
  }
}

async function saveBandwidthModeToDB(mode: string): Promise<void> {
  try {
    const db = await openSwDB();
    return new Promise((resolve) => {
      const tx = db.transaction(DRAFTS_STORE, 'readwrite');
      const store = tx.objectStore(DRAFTS_STORE);
      const req = store.put({ id: 'setting-bandwidth-mode', value: mode });
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      tx.oncomplete = () => db.close();
    });
  } catch (err) {
    console.warn('[SW] Could not persist bandwidthMode:', err);
  }
}

// Initialise saved bandwidth mode from storage on service worker boot
getSavedBandwidthMode().then((mode) => {
  if (mode) {
    bandwidthModeState = mode.toLowerCase();
    console.log('[SW] Initialized bandwidthMode state to:', bandwidthModeState);
  }
});

// -----------------------------------------------------------------------------
// 3. IMAGE REQUEST DETECTION & LOW-BANDWIDTH COMPRESSION ENGINE
// -----------------------------------------------------------------------------

/**
 * Identifies whether an incoming request is targeting an image resource.
 */
function isImageRequest(request: Request, url: URL): boolean {
  if (request.destination === 'image') return true;
  const imageExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'];
  const pathnameLower = url.pathname.toLowerCase();
  if (imageExtensions.some((ext) => pathnameLower.endsWith(ext))) return true;
  if (url.hostname.includes('unsplash.com') || url.hostname.includes('images.')) return true;
  const acceptHeader = request.headers.get('Accept') || '';
  if (acceptHeader.startsWith('image/')) return true;
  return false;
}

/**
 * Derives a canonical compressed cache key for an image URL.
 */
function getCompressedCacheKey(url: URL): string {
  const cleanUrl = new URL(url.href);
  return `${cleanUrl.origin}${cleanUrl.pathname}?worldlink-lowres=true`;
}

/**
 * Optimizes external CDN URLs (such as Unsplash) for low resolution and minimal weight.
 */
function getLowResolutionCdnUrl(url: URL): string {
  if (url.hostname.includes('unsplash.com')) {
    const lowRes = new URL(url.href);
    lowRes.searchParams.set('w', '320');
    lowRes.searchParams.set('q', '35');
    lowRes.searchParams.set('auto', 'format');
    return lowRes.href;
  }
  return url.href;
}

/**
 * Applies a standard compression transformation to an image blob:
 * Downscales dimensions (max width/height 320px) and applies quality compression (0.4 JPEG).
 */
async function applyStandardCompression(
  imageBlob: Blob,
  maxDimension = 320,
  quality = 0.4
): Promise<{ blob: Blob; contentType: string; transformed: boolean }> {
  // SVG vector assets are already minimal
  if (imageBlob.type === 'image/svg+xml' || imageBlob.size < 4096) {
    return { blob: imageBlob, contentType: imageBlob.type || 'image/svg+xml', transformed: false };
  }

  // Use OffscreenCanvas in Service Worker environment for standard transformation
  if (typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap !== 'undefined') {
    try {
      const bitmap = await createImageBitmap(imageBlob);
      let targetWidth = bitmap.width;
      let targetHeight = bitmap.height;

      // Scale down proportionally
      if (targetWidth > maxDimension || targetHeight > maxDimension) {
        if (targetWidth >= targetHeight) {
          targetHeight = Math.max(1, Math.round((targetHeight * maxDimension) / targetWidth));
          targetWidth = maxDimension;
        } else {
          targetWidth = Math.max(1, Math.round((targetWidth * maxDimension) / targetHeight));
          targetHeight = maxDimension;
        }
      }

      const canvas = new OffscreenCanvas(targetWidth, targetHeight);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'medium';
        ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);

        // Compress to low-resolution JPEG at 0.4 quality
        const mimeType = 'image/jpeg';
        const compressedBlob = await canvas.convertToBlob({
          type: mimeType,
          quality,
        });

        bitmap.close();
        return { blob: compressedBlob, contentType: mimeType, transformed: true };
      }
      bitmap.close();
    } catch (canvasErr) {
      console.warn('[SW] Canvas transformation skipped (tainted or unsupported):', canvasErr);
    }
  }

  return {
    blob: imageBlob,
    contentType: imageBlob.type || 'image/jpeg',
    transformed: false,
  };
}

/**
 * Fallback lightweight vector placeholder when offline and no cache entry exists.
 */
function generateLowBandwidthPlaceholderSvg(width = 320, height = 220): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="100%" height="100%" fill="#090d16"/>
    <rect x="2" y="2" width="${width - 4}" height="${height - 4}" rx="12" fill="#0f172a" stroke="#1e293b" stroke-width="2"/>
    <circle cx="${width / 2}" cy="${height * 0.38}" r="22" fill="#1e293b"/>
    <path d="M ${width / 2 - 12} ${height * 0.38 + 5} L ${width / 2 - 4} ${height * 0.38 - 6} L ${width / 2 + 5} ${height * 0.38 + 3} L ${width / 2 + 12} ${height * 0.38 - 3}" stroke="#38bdf8" stroke-width="2" fill="none" stroke-linecap="round"/>
    <text x="50%" y="${height * 0.65}" fill="#f59e0b" font-family="system-ui,-apple-system,sans-serif" font-size="12" text-anchor="middle" font-weight="700">GIRMAIC WORLDLINK</text>
    <text x="50%" y="${height * 0.78}" fill="#94a3b8" font-family="system-ui,-apple-system,sans-serif" font-size="10" text-anchor="middle">Low Bandwidth Mode Active</text>
  </svg>`;
}

/**
 * Intercepts image requests:
 * If bandwidthMode is 'low' (or 'ultra-low'), checks the compressed image cache first,
 * or applies a standard compression transformation and caches the result.
 */
async function handleImageRequest(event: FetchEvent, request: Request, url: URL): Promise<Response> {
  const isLowBandwidth = bandwidthModeState === 'low' || bandwidthModeState === 'ultra-low';

  if (isLowBandwidth) {
    const imageCache = await caches.open(COMPRESSED_IMAGE_CACHE);
    const cacheKey = getCompressedCacheKey(url);

    // 1. Dynamically serve compressed low-resolution version if available in cache
    const cachedLowRes = await imageCache.match(cacheKey);
    if (cachedLowRes) {
      console.log('[SW] Serving cached compressed low-res image for:', url.pathname);
      const headers = new Headers(cachedLowRes.headers);
      headers.set('X-WorldLink-Image-Strategy', 'cached-lowres');
      headers.set('X-WorldLink-Bandwidth-Mode', bandwidthModeState);
      headers.set('X-WorldLink-Compressed', 'true');

      return new Response(cachedLowRes.body, {
        status: cachedLowRes.status,
        statusText: cachedLowRes.statusText,
        headers,
      });
    }

    // 2. Not in cache: Apply standard compression transformation
    try {
      const lowResCdnUrl = getLowResolutionCdnUrl(url);
      let networkResponse: Response;

      try {
        networkResponse = await fetch(lowResCdnUrl, { mode: 'cors' });
      } catch {
        networkResponse = await fetch(request);
      }

      if (!networkResponse.ok && networkResponse.type !== 'opaque') {
        throw new Error(`Image network fetch failed: ${networkResponse.status}`);
      }

      // Opaque cross-origin responses expose an empty 0-byte blob; return directly without caching
      if (networkResponse.type === 'opaque') {
        return networkResponse;
      }

      // Read blob and perform standard compression transformation
      const rawBlob = await networkResponse.blob();
      const { blob: compressedBlob, contentType } = await applyStandardCompression(rawBlob, 320, 0.4);

      const compressedResponse = new Response(compressedBlob, {
        status: 200,
        statusText: 'OK',
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(compressedBlob.size),
          'X-WorldLink-Image-Strategy': 'dynamically-compressed',
          'X-WorldLink-Bandwidth-Mode': bandwidthModeState,
          'X-WorldLink-Compressed': 'true',
          'Cache-Control': 'public, max-age=604800, immutable',
        },
      });

      // Save into compressed low-resolution cache for dynamic serving on future requests
      event.waitUntil(imageCache.put(cacheKey, compressedResponse.clone()));

      return compressedResponse;
    } catch (err) {
      console.warn('[SW] Standard image compression failed or offline:', url.pathname, err);

      // Offline fallback hierarchy: check static cache, /icon.svg, or SVG placeholder
      const cachedStatic = await caches.match(request);
      if (cachedStatic) return cachedStatic;

      const iconFallback = await caches.match('/icon.svg');
      if (iconFallback) return iconFallback;

      return new Response(generateLowBandwidthPlaceholderSvg(320, 220), {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml',
          'X-WorldLink-Offline': 'true',
          'X-WorldLink-Bandwidth-Mode': bandwidthModeState,
        },
      });
    }
  }

  // If bandwidthMode is NOT 'low', use standard stale-while-revalidate / cache-first flow
  const staticCache = await caches.open(STATIC_CACHE);
  const cachedResponse = await staticCache.match(request);

  const fetchPromise = fetch(request)
    .then((networkResponse) => {
      if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
        staticCache.put(request, networkResponse.clone());
      }
      return networkResponse;
    })
    .catch(async () => {
      if (cachedResponse) return cachedResponse;
      const iconFallback = await caches.match('/icon.svg');
      return (
        iconFallback ||
        new Response(generateLowBandwidthPlaceholderSvg(320, 220), {
          status: 200,
          headers: { 'Content-Type': 'image/svg+xml', 'X-WorldLink-Offline': 'true' },
        })
      );
    });

  return cachedResponse || fetchPromise;
}

// -----------------------------------------------------------------------------
// 4. INSTALL LIFECYCLE: Pre-cache Application Shell, CSS, and Critical Images
// -----------------------------------------------------------------------------
self.addEventListener('install', (event: ExtendableEvent) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then(async (cache) => {
        console.log('[SW] Pre-caching application shell, CSS, and critical images...');
        await Promise.allSettled(
          PRECACHE_ASSETS.map(async (assetUrl) => {
            try {
              const res = await fetch(assetUrl, { cache: 'no-cache' });
              if (res.ok) {
                await cache.put(assetUrl, res);
              }
            } catch (err) {
              console.warn(`[SW] Pre-cache item skipped (${assetUrl}):`, err);
            }
          })
        );
      })
      .then(() => self.skipWaiting())
  );
});

// -----------------------------------------------------------------------------
// 5. ACTIVATE LIFECYCLE: Cache Maintenance & Client Claim
// -----------------------------------------------------------------------------
self.addEventListener('activate', (event: ExtendableEvent) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => {
        return Promise.all(
          keys
            .filter(
              (key) =>
                key !== STATIC_CACHE &&
                key !== API_CACHE &&
                key !== COMPRESSED_IMAGE_CACHE
            )
            .map((key) => caches.delete(key))
        );
      })
      .then(() => self.clients.claim())
  );
});

// -----------------------------------------------------------------------------
// 6. FETCH EVENT LISTENER
// -----------------------------------------------------------------------------
self.addEventListener('fetch', (event: FetchEvent) => {
  const request = event.request;
  const url = new URL(request.url);

  // Ignore non-http(s) and WebSocket connections
  if (!url.protocol.startsWith('http') || url.pathname === '/ws') {
    return;
  }

  // A. Navigation / Document Requests: Network-First with App Shell Fallback
  if (request.mode === 'navigate' || request.destination === 'document') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.status === 200) {
            const clone = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, clone));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const shell = await caches.match('/index.html');
          return shell || new Response('Offline - GIRMAIC WORLDLINK', {
            headers: { 'Content-Type': 'text/html' },
          });
        })
    );
    return;
  }

  // B. API Requests (/api/*)
  if (url.pathname.startsWith('/api/')) {
    // Intercept POST /api/feed for offline draft preservation when network is down
    if (request.method === 'POST' && url.pathname === '/api/feed') {
      event.respondWith(
        fetch(request.clone()).catch(async (fetchError) => {
          console.log('[SW] Network offline on /api/feed POST. Storing offline draft using existing utility...', fetchError);
          try {
            const body = await request.clone().json();
            const draftId = 'draft-sw-' + Date.now();
            const draftItem: PostDraft = {
              id: draftId,
              content: body.content || '',
              mediaType: body.mediaType || 'none',
              mediaUrl: body.mediaUrl || undefined,
              mediaAlt:
                typeof body.mediaAlt === 'string' && body.mediaAlt.trim()
                  ? body.mediaAlt.trim().slice(0, 300)
                  : undefined,
              tags: body.tags || ['OfflineDraft'],
              originalLanguage: body.originalLanguage || 'en',
              pollData: body.pollData || undefined,
              createdAt: new Date().toISOString(),
            };

            await saveDraftToIndexedDB(draftItem);

            const clients = await self.clients.matchAll({ type: 'window' });
            clients.forEach((c) =>
              c.postMessage({
                type: 'DRAFT_SAVED_OFFLINE',
                payload: draftItem,
              })
            );

            if ('sync' in self.registration) {
              try {
                // @ts-ignore
                await self.registration.sync.register('sync-drafts');
              } catch (e) {
                // ignore
              }
            }

            const mockPost = {
              ...draftItem,
              author: {
                id: 'current-user',
                username: 'you',
                displayName: 'You (Offline)',
                avatarUrl:
                  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
                isVerified: false,
              },
              likesCount: 0,
              commentsCount: 0,
              sharesCount: 0,
              repostsCount: 0,
              bookmarksCount: 0,
              safetyScore: 98,
              isAiFlagged: false,
              moderationStatus: 'approved',
            };

            return new Response(
              JSON.stringify({
                success: true,
                offlineQueued: true,
                post: mockPost,
                message:
                  'Post saved to offline draft queue. Will automatically sync when connectivity is restored.',
              }),
              {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
              }
            );
          } catch (parseErr) {
            return new Response(
              JSON.stringify({ error: 'Failed to process offline draft', details: String(parseErr) }),
              { status: 503, headers: { 'Content-Type': 'application/json' } }
            );
          }
        })
      );
      return;
    }

    // Never cache private or authenticated API responses in shared SW CacheStorage
    if (request.method === 'GET' && isPrivateApiRequest(request, url)) {
      return;
    }

    // Stale-While-Revalidate for public Network-First GET API Requests
    if (request.method === 'GET') {
      event.respondWith(
        (async () => {
          const apiCache = await caches.open(API_CACHE);
          const cachedResponse = await apiCache.match(request);

          // 1. Fast offline path: if navigator is explicitly offline, serve stale cache immediately
          if (typeof navigator !== 'undefined' && !navigator.onLine && cachedResponse) {
            console.log('[SW] Device offline: Serving stale cache for API request:', url.pathname);
            const headers = new Headers(cachedResponse.headers);
            headers.set('X-WorldLink-Strategy', 'stale-while-revalidate');
            headers.set('X-WorldLink-Offline-Cache', 'true');
            return new Response(cachedResponse.body, {
              status: cachedResponse.status,
              statusText: cachedResponse.statusText,
              headers,
            });
          }

          // 2. Check if request specifically prefers instant stale-while-revalidate response
          const prefersInstantStale = request.headers.get('X-Prefer-Stale') === 'true';

          if (prefersInstantStale && cachedResponse) {
            // Serve stale response immediately while revalidating via network in background
            const revalidatePromise = fetch(request.clone())
              .then(async (networkResponse) => {
                if (networkResponse && networkResponse.status === 200) {
                  await apiCache.put(request, networkResponse.clone());
                }
                return networkResponse;
              })
              .catch((err) => {
                console.warn('[SW] Background revalidation failed:', request.url, err);
                return null;
              });

            event.waitUntil(revalidatePromise);

            const headers = new Headers(cachedResponse.headers);
            headers.set('X-WorldLink-Strategy', 'stale-while-revalidate');
            headers.set('X-WorldLink-Offline-Cache', 'true');

            return new Response(cachedResponse.body, {
              status: cachedResponse.status,
              statusText: cachedResponse.statusText,
              headers,
            });
          }

          // 3. Default Network-First execution with timeout to prevent hanging on flaky networks
          try {
            const networkFetchPromise = fetch(request.clone());

            // 2.5s network timeout: if the network is sluggish, fallback to stale cache
            const timeoutPromise = new Promise<Response>((_, reject) => {
              setTimeout(() => reject(new Error('Network timeout')), 2500);
            });

            const networkResponse = await Promise.race([networkFetchPromise, timeoutPromise]);

            if (networkResponse && networkResponse.status === 200) {
              const responseToCache = networkResponse.clone();
              event.waitUntil(apiCache.put(request, responseToCache));

              const headers = new Headers(networkResponse.headers);
              headers.set('X-WorldLink-Strategy', 'network-first');
              return new Response(networkResponse.body, {
                status: networkResponse.status,
                statusText: networkResponse.statusText,
                headers,
              });
            }

            // If response is not 200 and we have cached data, fall back to stale cache
            if (cachedResponse) {
              console.log('[SW] Network error response. Falling back to stale cache:', url.pathname);
              const headers = new Headers(cachedResponse.headers);
              headers.set('X-WorldLink-Strategy', 'stale-while-revalidate');
              headers.set('X-WorldLink-Offline-Cache', 'true');
              return new Response(cachedResponse.body, {
                status: cachedResponse.status,
                statusText: cachedResponse.statusText,
                headers,
              });
            }

            return networkResponse;
          } catch (networkError) {
            console.warn('[SW] Network fetch failed or timed out. Serving stale-while-revalidate:', url.pathname, networkError);

            // Network failed or timed out: serve stale response from cache to maintain offline functionality
            if (cachedResponse) {
              const headers = new Headers(cachedResponse.headers);
              headers.set('X-WorldLink-Strategy', 'stale-while-revalidate');
              headers.set('X-WorldLink-Offline-Cache', 'true');

              return new Response(cachedResponse.body, {
                status: cachedResponse.status,
                statusText: cachedResponse.statusText,
                headers,
              });
            }

            // No cached copy available: return structured fallback payload
            const fallbackData: Record<string, any> = {
              cached: false,
              offline: true,
              message: 'GIRMAIC WORLDLINK Offline Mode: Network unavailable',
            };

            if (url.pathname.includes('/feed')) fallbackData.posts = [];
            if (url.pathname.includes('/communities')) fallbackData.communities = [];
            if (url.pathname.includes('/conversations')) fallbackData.conversations = [];
            if (url.pathname.includes('/proposals')) fallbackData.proposals = [];

            return new Response(JSON.stringify(fallbackData), {
              status: 200,
              headers: {
                'Content-Type': 'application/json',
                'X-WorldLink-Offline': 'true',
              },
            });
          }
        })()
      );
      return;
    }

    return;
  }

  // C. Intercept Image Requests (With dynamic low-bandwidth compressed cache & transformation)
  if (isImageRequest(request, url)) {
    event.respondWith(handleImageRequest(event, request, url));
    return;
  }

  // D. Other Static Assets (CSS Stylesheets, Scripts, Web Fonts) - Stale-While-Revalidate
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
            const responseToCache = networkResponse.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put(request, responseToCache));
          }
          return networkResponse;
        })
        .catch(() => undefined);

      return (
        cachedResponse ||
        fetchPromise.then((res) => res || new Response('Asset not found', { status: 404 }))
      );
    })
  );
});

// -----------------------------------------------------------------------------
// 7. BACKGROUND SYNC & OFFLINE DRAFT POSTING (Background Sync API)
// -----------------------------------------------------------------------------

/**
 * Iterates through offline drafts stored in IndexedDB using the existing utility,
 * triggers a background POST request to the API for each draft, and updates
 * the UI once the sync concludes.
 */
async function syncPendingDrafts(): Promise<{ syncedCount: number; syncedPosts: any[] }> {
  console.log('[SW] Background sync triggered: Checking offline drafts...');

  const drafts: PostDraft[] = await getAllDraftsFromIndexedDB();
  if (!drafts || drafts.length === 0) {
    return { syncedCount: 0, syncedPosts: [] };
  }

  // Notify open client windows (which hold the in-memory session token) to flush drafts safely
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  if (clients.length > 0) {
    clients.forEach((c) =>
      c.postMessage({
        type: 'TRIGGER_CLIENT_SYNC',
        payload: { pendingCount: drafts.length },
      })
    );
    return { syncedCount: 0, syncedPosts: [] };
  }

  const syncedPosts: any[] = [];
  let syncedCount = 0;

  for (const draft of drafts) {
    try {
      const response = await fetch('/api/feed', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-WorldLink-Sync': 'background-sync',
        },
        body: JSON.stringify({
          content: draft.content,
          mediaType: draft.mediaType || 'none',
          mediaUrl: draft.mediaUrl,
          mediaAlt: draft.mediaAlt,
          tags: draft.tags && draft.tags.length > 0 ? draft.tags : ['WorldLink'],
          originalLanguage: draft.originalLanguage || 'en',
          pollData: draft.pollData,
        }),
      });

      if (response.status === 401) {
        // Requires user sign-in inside an active window; keep drafts safely queued
        break;
      }

      if (response.ok) {
        const data = await response.json();
        if (data.post) {
          syncedPosts.push(data.post);
        }
        await deleteDraftFromIndexedDB(draft.id);
        syncedCount++;
      } else {
        console.warn(`[SW] Background POST failed for draft ${draft.id} with status: ${response.status}`);
      }
    } catch (e) {
      console.warn('[SW] Sync attempt halted due to network disconnection:', draft.id, e);
      break;
    }
  }

  // Update the UI once the sync concludes
  if (syncedCount > 0) {
    console.log(`[SW] Sync concluded with ${syncedCount} published post(s). Updating active UI clients...`);
    const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    clients.forEach((c) =>
      c.postMessage({
        type: 'DRAFTS_SYNCED_SUCCESS',
        payload: {
          syncedCount,
          syncedPosts,
          syncedAt: new Date().toISOString(),
        },
      })
    );

    // Optional native notification if granted
    try {
      if ('Notification' in self && Notification.permission === 'granted') {
        self.registration.showNotification('GIRMAIC WORLDLINK', {
          body: `${syncedCount} offline draft${syncedCount > 1 ? 's were' : ' was'} successfully synchronized to the global feed!`,
          icon: '/icon.svg',
          badge: '/icon.svg',
          tag: 'worldlink-background-sync',
        });
      }
    } catch (notifErr) {
      // Ignored if Notification API is unavailable
    }
  }

  return { syncedCount, syncedPosts };
}

// Listen for 'sync' events from Background Sync API
self.addEventListener('sync', (event: any) => {
  const syncTag = event?.tag || 'sync-drafts';
  console.log(`[SW] 'sync' event received (tag: ${syncTag}). Starting background sync handler...`);
  event.waitUntil(syncPendingDrafts());
});

// -----------------------------------------------------------------------------
// 8. MESSAGE EVENT (Client-Worker Interaction & Bandwidth Mode Synchronization)
// -----------------------------------------------------------------------------
self.addEventListener('message', (event: ExtendableMessageEvent) => {
  if (!event.data) return;

  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  // Handle client-requested draft sync trigger
  if (event.data.type === 'SYNC_DRAFTS' || event.data.type === 'TRIGGER_SYNC') {
    console.log('[SW] Manual draft sync message received from client window.');
    event.waitUntil(syncPendingDrafts());
  }

  // Handle dynamic Bandwidth Mode updates from the application
  if (event.data.type === 'SET_BANDWIDTH_MODE') {
    const mode = event.data.payload?.bandwidthMode || event.data.payload?.mode || event.data.payload;
    if (typeof mode === 'string') {
      bandwidthModeState = mode.toLowerCase();
      console.log('[SW] Updated bandwidthMode state to:', bandwidthModeState);
      saveBandwidthModeToDB(bandwidthModeState);
    }
  }

  if (event.data.type === 'GET_BANDWIDTH_MODE') {
    event.source?.postMessage({
      type: 'BANDWIDTH_MODE_RESPONSE',
      payload: { bandwidthMode: bandwidthModeState },
    });
  }
});
