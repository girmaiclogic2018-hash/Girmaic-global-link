import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'http';
import crypto from 'crypto';

export interface ClientConnection {
  ws: WebSocket;
  userId: string;
  username: string;
  displayName: string;
  isAuthenticated: boolean;
  currentRoom?: string; // conversationId, liveStreamId, or callRoomId
  bandwidthMode: string;
  lastPing: number;
}

export interface WsAuthValidator {
  verifyToken: (token: string) => { userId: string; username: string; displayName: string; bandwidthMode: string } | null;
  canJoinRoom: (userId: string | null, roomId: string) => boolean;
}

export class RealtimeManager {
  private wss: WebSocketServer | null = null;
  private clients: Map<WebSocket, ClientConnection> = new Map();
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private validator: WsAuthValidator | null = null;

  public init(server: Server, validator?: WsAuthValidator) {
    this.validator = validator || null;
    this.wss = new WebSocketServer({
      server,
      path: '/ws',
      maxPayload: 64 * 1024, // 64KB max message size to guard against memory exhaustion
    });

    this.wss.on('connection', (ws: WebSocket) => {
      const conn: ClientConnection = {
        ws,
        userId: 'guest-' + crypto.randomUUID(),
        username: 'Guest',
        displayName: 'Guest',
        isAuthenticated: false,
        bandwidthMode: 'standard',
        lastPing: Date.now(),
      };
      this.clients.set(ws, conn);

      this.sendToClient(ws, {
        type: 'CONNECTED',
        payload: {
          clientId: conn.userId,
          stunServer: process.env.STUN_SERVER_URL || 'stun:stun.l.google.com:19302',
          serverTime: new Date().toISOString(),
          welcome: 'Connected to GIRMAIC WORLDLINK Realtime Node',
        },
      });

      ws.on('message', (raw: string | Buffer) => {
        try {
          const text = raw.toString();
          if (text.length > 64 * 1024) return;
          const msg = JSON.parse(text);
          if (!msg || typeof msg.type !== 'string') return;
          this.handleMessage(ws, msg);
        } catch (e) {
          console.error('Error parsing WS message:', e);
        }
      });

      ws.on('close', () => {
        const client = this.clients.get(ws);
        if (client && client.currentRoom) {
          this.broadcastToRoom(
            client.currentRoom,
            {
              type: 'USER_LEFT',
              payload: { userId: client.userId, username: client.username },
            },
            ws
          );
        }
        this.clients.delete(ws);
      });

      ws.on('error', (err) => {
        console.warn('WS client error:', err);
      });
    });

    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
    }

    this.heartbeatTimer = setInterval(() => {
      const now = Date.now();
      for (const [ws, conn] of this.clients.entries()) {
        if (now - conn.lastPing > 60000) {
          ws.terminate();
          this.clients.delete(ws);
        }
      }
    }, 30000);

    console.log('GIRMAIC WORLDLINK Realtime WebSocket & WebRTC Signaling Server active at /ws');
  }

  public shutdown() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    this.wss?.close();
    this.clients.clear();
  }

  private handleMessage(ws: WebSocket, msg: { type: string; payload?: any }) {
    const client = this.clients.get(ws);
    if (!client) return;
    client.lastPing = Date.now();
    const payload = msg.payload && typeof msg.payload === 'object' ? msg.payload : {};

    switch (msg.type) {
      case 'AUTH': {
        const token = typeof payload.token === 'string' ? payload.token : '';
        if (this.validator && token) {
          const verified = this.validator.verifyToken(token);
          if (!verified) {
            this.sendToClient(ws, { type: 'AUTH_ERROR', payload: { error: 'Invalid session token' } });
            return;
          }
          client.userId = verified.userId;
          client.username = verified.username;
          client.displayName = verified.displayName;
          client.bandwidthMode = verified.bandwidthMode || 'standard';
          client.isAuthenticated = true;
          this.sendToClient(ws, { type: 'AUTH_OK', payload: { userId: client.userId } });
        } else {
          client.isAuthenticated = false;
          if (typeof payload.bandwidthMode === 'string') {
            client.bandwidthMode = payload.bandwidthMode;
          }
          this.sendToClient(ws, { type: 'AUTH_OK', payload: { userId: client.userId, guest: true } });
        }
        break;
      }

      case 'JOIN_ROOM': {
        const roomId = typeof payload.roomId === 'string' ? payload.roomId.slice(0, 128) : '';
        if (!roomId) return;
        if (this.validator && !this.validator.canJoinRoom(client.isAuthenticated ? client.userId : null, roomId)) {
          this.sendToClient(ws, { type: 'ROOM_ERROR', payload: { error: 'Access denied to room' } });
          return;
        }
        if (client.currentRoom && client.currentRoom !== roomId) {
          this.broadcastToRoom(
            client.currentRoom,
            {
              type: 'USER_LEFT',
              payload: { userId: client.userId, username: client.username },
            },
            ws
          );
        }
        client.currentRoom = roomId;
        this.sendToClient(ws, { type: 'JOINED_ROOM', payload: { roomId: client.currentRoom } });
        this.broadcastToRoom(
          client.currentRoom,
          {
            type: 'USER_JOINED',
            payload: { userId: client.userId, username: client.username },
          },
          ws
        );
        break;
      }

      case 'LEAVE_ROOM':
        if (client.currentRoom) {
          this.broadcastToRoom(
            client.currentRoom,
            {
              type: 'USER_LEFT',
              payload: { userId: client.userId, username: client.username },
            },
            ws
          );
          client.currentRoom = undefined;
        }
        break;

      case 'CHAT_MESSAGE': {
        if (!client.currentRoom || !client.isAuthenticated) return;
        const content = typeof payload.content === 'string' ? payload.content.trim().slice(0, 2000) : '';
        if (!content) return;
        this.broadcastToRoom(client.currentRoom, {
          type: 'CHAT_MESSAGE',
          payload: {
            content,
            lang: typeof payload.lang === 'string' ? payload.lang.slice(0, 10) : 'en',
            senderId: client.userId,
            senderName: client.displayName,
            timestamp: new Date().toISOString(),
          },
        });
        break;
      }

      case 'LIVE_REACTION': {
        if (!client.currentRoom) return;
        const reaction = typeof payload.reaction === 'string' ? payload.reaction.slice(0, 16) : '';
        if (!reaction) return;
        this.broadcastToRoom(client.currentRoom, {
          type: 'LIVE_REACTION',
          payload: {
            reaction,
            senderId: client.userId,
          },
        });
        break;
      }

      // WebRTC Peer-to-Peer Signaling (requires authenticated sender)
      case 'WEBRTC_OFFER':
      case 'WEBRTC_ANSWER':
      case 'WEBRTC_CANDIDATE':
      case 'WEBRTC_CALL_INVITE':
      case 'WEBRTC_CALL_END': {
        if (!client.isAuthenticated) {
          this.sendToClient(ws, { type: 'AUTH_ERROR', payload: { error: 'Sign in required for calling' } });
          return;
        }
        if (typeof payload.targetUserId === 'string' && payload.targetUserId) {
          this.sendToUser(payload.targetUserId, {
            type: msg.type,
            payload: {
              ...payload,
              senderId: client.userId,
              senderName: client.displayName,
            },
          });
        } else if (client.currentRoom) {
          this.broadcastToRoom(
            client.currentRoom,
            {
              type: msg.type,
              payload: {
                ...payload,
                senderId: client.userId,
                senderName: client.displayName,
              },
            },
            ws
          );
        }
        break;
      }

      case 'PING':
        this.sendToClient(ws, { type: 'PONG', payload: { time: Date.now() } });
        break;

      default:
        break;
    }
  }

  public broadcastToRoom(roomId: string, message: any, excludeWs?: WebSocket) {
    const data = JSON.stringify(message);
    for (const [ws, conn] of this.clients.entries()) {
      if (conn.currentRoom === roomId && ws !== excludeWs && ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    }
  }

  public sendToUser(userId: string, message: any) {
    const data = JSON.stringify(message);
    for (const [ws, conn] of this.clients.entries()) {
      if (conn.userId === userId && ws.readyState === WebSocket.OPEN) {
        ws.send(data);
      }
    }
  }

  public sendToClient(ws: WebSocket, message: any) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  public getActiveConnectionsCount(): number {
    return this.clients.size;
  }
}

export const realtimeManager = new RealtimeManager();
