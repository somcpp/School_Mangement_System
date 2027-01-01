/**
 * @file socket.server.ts
 * @description The live connection. It tells people at the same school who is online, and will
 * carry new notices and messages. Everyone on it has signed in, and it takes no messages from the
 * browser yet: chat comes back in step 9 of the plan, saved and with checked recipients.
 */
import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { prisma } from '../db/prisma.js';
import { allowedOrigins } from '../middleware/origin.middleware.js';
import { verifyAccessToken } from '../utils/jwt.js';

interface SocketUser {
  userId: string;
  schoolId: string | null;
}

let io: SocketIOServer | null = null;

const userRoom = (userId: string) => `user:${userId}`;
const schoolRoom = (schoolId: string) => `school:${schoolId}`;

const readToken = (socket: Socket): string | undefined => {
  const fromClient: unknown = socket.handshake.auth?.token;
  if (typeof fromClient === 'string' && fromClient) return fromClient;
  const cookie = socket.handshake.headers.cookie?.split('; ').find((c) => c.startsWith('accessToken='));
  return cookie && decodeURIComponent(cookie.slice('accessToken='.length));
};

const authenticateSocket = async (socket: Socket, next: (error?: Error) => void) => {
  try {
    const token = readToken(socket);
    if (!token) return next(new Error('Sign in to connect'));

    const { userId } = verifyAccessToken(token);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, schoolId: true, status: true, school: { select: { status: true } } },
    });
    if (!user || user.status !== 'ACTIVE' || user.school?.status === 'SUSPENDED') {
      return next(new Error('Sign in to connect'));
    }
    socket.data.user = { userId: user.id, schoolId: user.schoolId } satisfies SocketUser;
    return next();
  } catch {
    return next(new Error('Sign in to connect'));
  }
};

export const initSocketServer = (httpServer: HttpServer): SocketIOServer => {
  const server = new SocketIOServer(httpServer, {
    cors: { origin: allowedOrigins, credentials: true, methods: ['GET', 'POST'] },
    maxHttpBufferSize: 10_000,
  });
  io = server;
  server.use(authenticateSocket);

  server.on('connection', async (socket) => {
    const { userId, schoolId } = socket.data.user as SocketUser;
    const isOnline = () => (server.sockets.adapter.rooms.get(userRoom(userId))?.size ?? 0) > 0;
    const wasOnline = isOnline();
    await socket.join(userRoom(userId));
    if (!schoolId) return;

    const room = schoolRoom(schoolId);
    await socket.join(room);
    const online = await server.in(room).fetchSockets();
    socket.emit('online_users', [...new Set(online.map((s) => (s.data.user as SocketUser).userId))]);
    if (!wasOnline) socket.to(room).emit('user_status_change', { userId, status: 'Online' });

    socket.on('disconnect', () => {
      if (!isOnline()) server.to(room).emit('user_status_change', { userId, status: 'Offline' });
    });
  });

  return server;
};

/** Closes a person's live connections when their sessions end. */
export const disconnectUser = (userId: string) => {
  io?.in(userRoom(userId)).disconnectSockets(true);
};
