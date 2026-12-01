import { Server as HttpServer } from 'http';
import { Secret } from 'jsonwebtoken';
import { Server } from 'socket.io';
import config from '../config';
import { USER_ROLES } from '../enums/user';
import { logger } from '../shared/logger';
import { jwtHelper } from './jwtHelper';

export const ADMIN_ROOM = 'admin';

let io: Server | null = null;

// Socket server start kore. Shudhu valid ADMIN token thakle connect hote dey,
// ar admin-der 'admin' room-e join koray.
// Client: io(URL, { auth: { token: '<accessToken>' } })
const initSocket = (server: HttpServer) => {
  io = new Server(server, {
    cors: { origin: '*' },
  });

  io.use((socket, next) => {
    try {
      const raw =
        (socket.handshake.auth?.token as string | undefined) ||
        (socket.handshake.headers.authorization as string | undefined);
      const token = raw?.startsWith('Bearer') ? raw.split(' ')[1] : raw;
      if (!token) return next(new Error('You are not authorized'));

      const user = jwtHelper.verifyToken(token, config.jwt.jwt_secret as Secret);
      if (user.role !== USER_ROLES.ADMIN) {
        return next(new Error("You don't have permission"));
      }
      socket.data.user = user;
      next();
    } catch {
      next(new Error('You are not authorized'));
    }
  });

  io.on('connection', socket => {
    socket.join(ADMIN_ROOM);
    logger.info(`🔌 Admin socket connected: ${socket.id}`);
    socket.on('disconnect', () => {
      logger.info(`🔌 Admin socket disconnected: ${socket.id}`);
    });
  });

  return io;
};

const emitToAdmins = (event: string, data: unknown) => {
  io?.to(ADMIN_ROOM).emit(event, data);
};

export const socketHelper = { initSocket, emitToAdmins };
