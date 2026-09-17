import { WebSocketServer, WebSocket } from 'ws';
import type { Server } from 'http';

export interface ClientConnection {
  ws: WebSocket;
  userId: string;
  username: string;
  currentRoom?: string; // conversationId, liveStreamId, or callRoomId
  bandwidthMode: string;
  lastPing: number;
}

export class RealtimeManager {
  private wss: WebSocketServer | null = null;
  private clients: Map<WebSocket, ClientConnection> = new Map();

  public init(server: Server) {
    this.wss = new WebSocketServer({ server, path: '/ws' });

    this.wss.on('connection', (ws: WebSocket) => {
      const conn: ClientConnection = {
        ws,
        userId: 'guest-' + Math.random().toString(36).substring(7),
        username: 'Guest',
        bandwidthMode: 'standard',
        lastPing: Date.now(),
      };
      this.clients.set(ws, conn);

      // Send initial welcome message
      this.sendToClient(ws, {
        type: 'CONNECTED',
        payload: {
          clientId: conn.userId,
          stunServer: 'stun:stun.l.google.com:19302',
          serverTime: new Date().toISOString(),
          welcome: 'Connected to GIRMAIC WORLDLINK Realtime Node',
        },
      });

      ws.on('message', (raw: string | Buffer) => {
        try {
          const msg = JSON.parse(raw.toString());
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

    // Periodic heartbeat
    setInterval(() => {
      const now = Date.now();
      for (const [ws, conn] of this.clients.entries()) {
        if (now - conn.lastPing > 45000) {
          ws.terminate();
          this.clients.delete(ws);
        }
      }
    }, 30000);

    console.log('GIRMAIC WORLDLINK Realtime WebSocket & WebRTC Signaling Server active at /ws');
  }

  private handleMessage(ws: WebSocket, msg: { type: string; payload: any }) {
    const client = this.clients.get(ws);
    if (!client) return;
    client.lastPing = Date.now();

    switch (msg.type) {
      case 'AUTH':
        client.userId = msg.payload.userId || client.userId;
        client.username = msg.payload.username || client.username;
        client.bandwidthMode = msg.payload.bandwidthMode || 'standard';
        this.sendToClient(ws, { type: 'AUTH_OK', payload: { userId: client.userId } });
        break;

      case 'JOIN_ROOM':
        // Join conversation, call room, or live stream
        client.currentRoom = msg.payload.roomId;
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

      case 'CHAT_MESSAGE':
        if (client.currentRoom) {
          this.broadcastToRoom(client.currentRoom, {
            type: 'CHAT_MESSAGE',
            payload: {
              ...msg.payload,
              senderId: client.userId,
              senderName: client.username,
              timestamp: new Date().toISOString(),
            },
          });
        }
        break;

      case 'LIVE_REACTION':
        if (client.currentRoom) {
          this.broadcastToRoom(client.currentRoom, {
            type: 'LIVE_REACTION',
            payload: {
              reaction: msg.payload.reaction,
              senderId: client.userId,
            },
          });
        }
        break;

      // WebRTC Peer-to-Peer Signaling (Video & Voice Calls)
      case 'WEBRTC_OFFER':
      case 'WEBRTC_ANSWER':
      case 'WEBRTC_CANDIDATE':
      case 'WEBRTC_CALL_INVITE':
      case 'WEBRTC_CALL_END':
        if (msg.payload.targetUserId) {
          this.sendToUser(msg.payload.targetUserId, {
            type: msg.type,
            payload: {
              ...msg.payload,
              senderId: client.userId,
              senderName: client.username,
            },
          });
        } else if (client.currentRoom) {
          this.broadcastToRoom(
            client.currentRoom,
            {
              type: msg.type,
              payload: {
                ...msg.payload,
                senderId: client.userId,
                senderName: client.username,
              },
            },
            ws
          );
        }
        break;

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
