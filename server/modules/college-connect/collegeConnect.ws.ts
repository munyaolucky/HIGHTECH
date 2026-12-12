import type { IncomingMessage, Server as HttpServer } from 'node:http';
import type { Socket } from 'node:net';
import { and, count, eq, isNull } from 'drizzle-orm';
import { WebSocket, WebSocketServer } from 'ws';
import { db } from '../../../src/db/index.ts';
import { chatCallParticipants, chatCalls, chatMembers } from '../../../src/db/schema.ts';
import { resolveSessionContextFromCookieHeader } from '../../middleware/auth.ts';

const WS_PATH = '/ws/college-connect';
const MAX_SIGNAL_BYTES = 16 * 1024;
const MAX_CALL_PARTICIPANTS = 8;

interface ConnectClient {
  ws: WebSocket;
  userId: number;
  userName: string;
  conversations: Set<string>;
  calls: Set<string>;
  isAlive: boolean;
}

class CollegeConnectHub {
  private wss: WebSocketServer | null = null;
  private clients = new Set<ConnectClient>();
  private heartbeatTimer: NodeJS.Timeout | null = null;

  attach(server: HttpServer): WebSocketServer {
    if (this.wss) return this.wss;
    const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_SIGNAL_BYTES * 2 });
    this.wss = wss;

    server.on('upgrade', (req, socket, head) => {
      void this.handleUpgrade(wss, req, socket as Socket, head);
    });

    wss.on('connection', (ws: WebSocket, _req: IncomingMessage, identity: {
      userId: number;
      userName: string;
    }) => {
      const client: ConnectClient = {
        ws,
        ...identity,
        conversations: new Set(),
        calls: new Set(),
        isAlive: true,
      };
      this.clients.add(client);
      ws.on('pong', () => {
        client.isAlive = true;
      });
      ws.on('message', (raw) => {
        void this.handlePayload(client, raw.toString('utf8'));
      });
      ws.on('close', () => this.removeClient(client));
      ws.on('error', () => this.removeClient(client));
    });

    this.heartbeatTimer = setInterval(() => {
      for (const client of this.clients) {
        if (!client.isAlive) {
          client.ws.terminate();
          this.removeClient(client);
          continue;
        }
        client.isAlive = false;
        if (client.ws.readyState === WebSocket.OPEN) client.ws.ping();
      }
    }, 30_000);
    this.heartbeatTimer.unref();

    server.once('close', () => {
      if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
      for (const client of this.clients) client.ws.terminate();
      this.clients.clear();
      wss.close();
      if (this.wss === wss) this.wss = null;
    });
    return wss;
  }

  broadcastConversation(conversationId: string, packet: Record<string, unknown>, exceptUserId?: number) {
    const serialized = JSON.stringify(packet);
    for (const client of this.clients) {
      if (
        client.userId !== exceptUserId &&
        client.conversations.has(conversationId) &&
        client.ws.readyState === WebSocket.OPEN
      ) {
        client.ws.send(serialized);
      }
    }
  }

  private async handleUpgrade(
    wss: WebSocketServer,
    req: IncomingMessage,
    socket: Socket,
    head: Buffer
  ) {
    let parsed: URL;
    try {
      parsed = new URL(req.url ?? '/', 'http://localhost');
    } catch {
      return;
    }
    if (parsed.pathname !== WS_PATH) return;
    try {
      const { portalUser } = await resolveSessionContextFromCookieHeader(req.headers.cookie, true);
      if (!portalUser || portalUser.accountStatus !== 'ACTIVE') {
        socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
        socket.destroy();
        return;
      }
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req, {
          userId: portalUser.pgUserId,
          userName: portalUser.fullName,
        });
      });
    } catch (error) {
      console.error('College Connect WebSocket authentication failed:', error);
      socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
      socket.destroy();
    }
  }

  private async handlePayload(client: ConnectClient, rawText: string) {
    if (rawText.length > MAX_SIGNAL_BYTES) {
      this.send(client, { type: 'error', error: 'Realtime payload exceeds the allowed size.' });
      return;
    }
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      this.send(client, { type: 'error', error: 'Invalid realtime message.' });
      return;
    }
    const type = String(payload.type ?? '');
    try {
      if (type === 'subscribe') {
        const conversationId = typeof payload.conversationId === 'string'
          ? payload.conversationId.trim()
          : '';
        if (!conversationId) throw new Error('Conversation ID is required.');
        const [membership] = await db
          .select({ id: chatMembers.id })
          .from(chatMembers)
          .where(and(
            eq(chatMembers.conversationId, conversationId),
            eq(chatMembers.userId, client.userId),
            eq(chatMembers.status, 'ACTIVE')
          ))
          .limit(1);
        if (!membership) throw new Error('Conversation access denied.');
        client.conversations.add(conversationId);
        this.send(client, { type: 'subscribed', conversationId });
        return;
      }
      if (type === 'typing') {
        const conversationId = typeof payload.conversationId === 'string'
          ? payload.conversationId.trim()
          : '';
        if (!client.conversations.has(conversationId)) {
          throw new Error('Subscribe to the conversation before sending typing updates.');
        }
        this.broadcastConversation(
          conversationId,
          { type: 'typing', conversationId, userId: client.userId, userName: client.userName },
          client.userId
        );
        return;
      }
      if (type === 'call:join') {
        const callId = typeof payload.callId === 'string' ? payload.callId.trim() : '';
        const [call] = await db
          .select({ id: chatCalls.id, conversationId: chatCalls.conversationId, status: chatCalls.status })
          .from(chatCalls)
          .where(eq(chatCalls.id, callId))
          .limit(1);
        if (!call || call.status === 'ENDED') throw new Error('Call is no longer active.');
        const [participant] = await db
          .select({ id: chatCallParticipants.id })
          .from(chatCallParticipants)
          .where(and(
            eq(chatCallParticipants.callId, callId),
            eq(chatCallParticipants.userId, client.userId),
            isNull(chatCallParticipants.leftAt)
          ))
          .limit(1);
        const [membership] = await db
          .select({ id: chatMembers.id })
          .from(chatMembers)
          .where(and(
            eq(chatMembers.conversationId, call.conversationId),
            eq(chatMembers.userId, client.userId),
            eq(chatMembers.status, 'ACTIVE')
          ))
          .limit(1);
        if (!participant || !membership) throw new Error('Join the conversation call before connecting media.');
        const [activeCount] = await db
          .select({ value: count() })
          .from(chatCallParticipants)
          .where(and(
            eq(chatCallParticipants.callId, callId),
            isNull(chatCallParticipants.leftAt)
          ));
        if (Number(activeCount.value) > MAX_CALL_PARTICIPANTS) {
          throw new Error('This meeting has reached its participant limit.');
        }
        const existing = Array.from(this.clients)
          .filter((other) => other !== client && other.calls.has(callId))
          .map((other) => ({ userId: other.userId, userName: other.userName }));
        client.calls.add(callId);
        this.send(client, { type: 'call:participants', callId, participants: existing });
        this.broadcastCall(callId, {
          type: 'call:participant-joined',
          callId,
          userId: client.userId,
          userName: client.userName,
        }, client.userId);
        return;
      }
      if (type === 'call:leave') {
        const callId = typeof payload.callId === 'string' ? payload.callId.trim() : '';
        if (client.calls.delete(callId)) {
          this.broadcastCall(callId, {
            type: 'call:participant-left',
            callId,
            userId: client.userId,
          }, client.userId);
        }
        return;
      }
      if (type === 'call:signal') {
        const callId = typeof payload.callId === 'string' ? payload.callId.trim() : '';
        const targetUserId = Number(payload.targetUserId);
        const signalType = payload.signalType;
        const signal = payload.signal;
        if (
          !client.calls.has(callId) ||
          !Number.isInteger(targetUserId) ||
          !['offer', 'answer', 'ice'].includes(String(signalType)) ||
          !signal ||
          typeof signal !== 'object' ||
          JSON.stringify(signal).length > MAX_SIGNAL_BYTES
        ) {
          throw new Error('Invalid or unauthorized call signaling packet.');
        }
        const packet = JSON.stringify({
          type: 'call:signal',
          callId,
          signalType,
          signal,
          fromUserId: client.userId,
          fromUserName: client.userName,
        });
        for (const recipient of this.clients) {
          if (
            recipient.userId === targetUserId &&
            recipient.calls.has(callId) &&
            recipient.ws.readyState === WebSocket.OPEN
          ) {
            recipient.ws.send(packet);
          }
        }
        return;
      }
      this.send(client, { type: 'error', error: 'Unsupported realtime message type.' });
    } catch (error) {
      this.send(client, {
        type: 'error',
        error: error instanceof Error ? error.message : 'Realtime message could not be processed.',
      });
    }
  }

  private broadcastCall(callId: string, packet: Record<string, unknown>, exceptUserId?: number) {
    const serialized = JSON.stringify(packet);
    for (const client of this.clients) {
      if (
        client.userId !== exceptUserId &&
        client.calls.has(callId) &&
        client.ws.readyState === WebSocket.OPEN
      ) {
        client.ws.send(serialized);
      }
    }
  }

  private removeClient(client: ConnectClient) {
    if (!this.clients.delete(client)) return;
    for (const callId of client.calls) {
      this.broadcastCall(callId, {
        type: 'call:participant-left',
        callId,
        userId: client.userId,
      }, client.userId);
    }
  }

  private send(client: ConnectClient, packet: Record<string, unknown>) {
    if (client.ws.readyState === WebSocket.OPEN) client.ws.send(JSON.stringify(packet));
  }
}

export const collegeConnectHub = new CollegeConnectHub();

export function attachCollegeConnectWebSocket(server: HttpServer): WebSocketServer {
  return collegeConnectHub.attach(server);
}
