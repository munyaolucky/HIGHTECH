import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Socket } from 'node:net';
import { WebSocket, WebSocketServer } from 'ws';
import { resolveSessionContextFromCookieHeader } from '../../middleware/auth.ts';
import {
  isConversationMember,
  isUserEnrolledOrAssignedCourse,
} from './learningCommunication.enrolment.adapter.ts';
import type { LCActor } from './learningCommunication.permissions.ts';

interface LCClient {
  ws: WebSocket;
  actor: LCActor;
  conversationRooms: Set<string>;
  courseRooms: Set<string>;
  isAlive: boolean;
}

const WS_PATH = '/ws/learning-communication';

class LearningCommunicationWebSocketHub {
  private wss: WebSocketServer | null = null;
  private clients = new Set<LCClient>();
  private heartbeatTimer: NodeJS.Timeout | null = null;

  attach(server: HttpServer): WebSocketServer {
    if (this.wss) return this.wss;

    const wss = new WebSocketServer({ noServer: true });
    this.wss = wss;

    server.on('upgrade', (req, socket, head) => {
      void this.handleUpgrade(wss, req, socket as Socket, head);
    });

    wss.on('connection', (ws: WebSocket, _req: IncomingMessage, actor: LCActor) => {
      const client: LCClient = {
        ws,
        actor,
        conversationRooms: new Set<string>(),
        courseRooms: new Set<string>(),
        isAlive: true,
      };
      this.clients.add(client);

      // Send initial presence snapshot + user identity ack
      this.sendJson(ws, {
        type: 'lc:connected',
        userId: actor.userId,
        onlineUserIds: this.getOnlineUserIds(),
      });

      this.broadcastPresence(actor.userId, true);

      ws.on('pong', () => {
        client.isAlive = true;
      });

      ws.on('message', (raw) => {
        void this.handleClientMessage(client, raw.toString('utf8'));
      });

      ws.on('close', () => {
        this.clients.delete(client);
        if (!this.isUserOnline(actor.userId)) {
          this.broadcastPresence(actor.userId, false);
        }
      });

      ws.on('error', () => {
        this.clients.delete(client);
      });
    });

    this.heartbeatTimer = setInterval(() => {
      for (const client of this.clients) {
        if (!client.isAlive) {
          client.ws.terminate();
          this.clients.delete(client);
          continue;
        }
        client.isAlive = false;
        if (client.ws.readyState === WebSocket.OPEN) {
          client.ws.ping();
        }
      }
    }, 30_000);
    this.heartbeatTimer.unref();

    server.once('close', () => {
      if (this.heartbeatTimer) {
        clearInterval(this.heartbeatTimer);
        this.heartbeatTimer = null;
      }
      this.clients.clear();
      wss.close();
    });

    return wss;
  }

  private async handleUpgrade(
    wss: WebSocketServer,
    req: IncomingMessage,
    socket: Socket,
    head: Buffer
  ): Promise<void> {
    try {
      const host = req.headers.host || 'localhost';
      const url = new URL(req.url || '/', `http://${host}`);
      if (url.pathname !== WS_PATH) {
        return; // Allow other WS endpoints (e.g., /ws/exam-messages) to handle upgrade
      }

      const session = await resolveSessionContextFromCookieHeader(req.headers.cookie);
      if (!session) {
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }

      let actor: LCActor | null = null;
      if (session.portalUser) {
        const p = session.portalUser;
        actor = {
          userId: String(p.uid || p.pgUserId),
          pgUserId: p.pgUserId,
          uid: p.uid,
          email: p.email,
          registrationNumber: p.registrationNumber,
          fullName: p.fullName,
          role: String(p.primaryRole || 'STUDENT').toUpperCase(),
          campusId: p.campusId ?? null,
          departmentId: p.departmentId ?? null,
        };
      } else if (session.staffUser) {
        const s = session.staffUser;
        actor = {
          userId: s.id,
          uid: s.id,
          email: s.email,
          registrationNumber: s.employeeNumber,
          fullName: s.fullName,
          role: String(s.role || 'STAFF').toUpperCase(),
          campusId: s.campusId ?? null,
          departmentId: s.departmentId ?? null,
        };
      }

      if (!actor) {
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req, actor);
      });
    } catch {
      if (!socket.destroyed) {
        socket.write('HTTP/1.1 500 Internal Server Error\r\nConnection: close\r\n\r\n');
        socket.destroy();
      }
    }
  }

  private async handleClientMessage(client: LCClient, raw: string): Promise<void> {
    if (Buffer.byteLength(raw, 'utf8') > 16384) {
      this.sendJson(client.ws, { type: 'lc:error', error: 'Payload exceeds size limit.' });
      return;
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      this.sendJson(client.ws, { type: 'lc:error', error: 'Invalid JSON payload.' });
      return;
    }

    const type = typeof payload.type === 'string' ? payload.type : '';
    const conversationId =
      typeof payload.conversationId === 'string' ? payload.conversationId.trim() : '';
    const courseId = typeof payload.courseId === 'string' ? payload.courseId.trim() : '';

    if (type === 'subscribe:conversation' && conversationId) {
      const allowed = await isConversationMember(client.actor.userId, conversationId);
      if (!allowed) {
        this.sendJson(client.ws, {
          type: 'lc:error',
          error: 'Access denied for conversation subscription.',
        });
        return;
      }
      client.conversationRooms.add(conversationId);
      return;
    }

    if (type === 'unsubscribe:conversation' && conversationId) {
      client.conversationRooms.delete(conversationId);
      return;
    }

    if (type === 'subscribe:course' && courseId) {
      const allowed = await isUserEnrolledOrAssignedCourse(client.actor, courseId);
      if (!allowed) {
        this.sendJson(client.ws, {
          type: 'lc:error',
          error: 'Access denied for course room subscription.',
        });
        return;
      }
      client.courseRooms.add(courseId);
      return;
    }

    if ((type === 'typing:start' || type === 'typing:stop') && conversationId) {
      const allowed = await isConversationMember(client.actor.userId, conversationId);
      if (!allowed) return;
      this.broadcastToConversation(
        conversationId,
        {
          type: 'typing:changed',
          conversationId,
          userId: client.actor.userId,
          userName: client.actor.fullName,
          isTyping: type === 'typing:start',
        },
        client.actor.userId
      );
      return;
    }

    if (type === 'presence:ping') {
      this.sendJson(client.ws, {
        type: 'presence:snapshot',
        onlineUserIds: this.getOnlineUserIds(),
      });
    }
  }

  private sendJson(ws: WebSocket, payload: unknown): void {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }

  isUserOnline(userId: string): boolean {
    for (const client of this.clients) {
      if (client.actor.userId === userId && client.ws.readyState === WebSocket.OPEN) {
        return true;
      }
    }
    return false;
  }

  getOnlineUserIds(): string[] {
    const ids = new Set<string>();
    for (const client of this.clients) {
      if (client.ws.readyState === WebSocket.OPEN) {
        ids.add(client.actor.userId);
      }
    }
    return Array.from(ids);
  }

  broadcastPresence(userId: string, isOnline: boolean): void {
    const payload = JSON.stringify({ type: 'presence:changed', userId, isOnline });
    for (const client of this.clients) {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(payload);
      }
    }
  }

  broadcastToConversation(
    conversationId: string,
    payload: unknown,
    excludeUserId?: string,
    explicitMemberIds?: string[]
  ): void {
    const serialized = JSON.stringify(payload);
    const memberSet = explicitMemberIds ? new Set(explicitMemberIds) : null;
    for (const client of this.clients) {
      if (excludeUserId && client.actor.userId === excludeUserId) continue;
      if (client.ws.readyState !== WebSocket.OPEN) continue;
      if (
        client.conversationRooms.has(conversationId) ||
        (memberSet && memberSet.has(client.actor.userId))
      ) {
        client.ws.send(serialized);
      }
    }
  }

  broadcastToCourse(courseId: string, payload: unknown): void {
    const serialized = JSON.stringify(payload);
    for (const client of this.clients) {
      if (client.ws.readyState !== WebSocket.OPEN) continue;
      if (client.courseRooms.has(courseId)) {
        client.ws.send(serialized);
      }
    }
  }

  sendToUser(userId: string, payload: unknown): void {
    const serialized = JSON.stringify(payload);
    for (const client of this.clients) {
      if (client.ws.readyState === WebSocket.OPEN && client.actor.userId === userId) {
        client.ws.send(serialized);
      }
    }
  }

  broadcastAll(payload: unknown): void {
    const serialized = JSON.stringify(payload);
    for (const client of this.clients) {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(serialized);
      }
    }
  }
}

export const lcSocketHub = new LearningCommunicationWebSocketHub();

export function attachLearningCommunicationWebSocket(server: HttpServer): WebSocketServer {
  return lcSocketHub.attach(server);
}
