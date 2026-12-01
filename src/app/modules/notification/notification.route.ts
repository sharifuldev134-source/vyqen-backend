import express from 'express';
import { USER_ROLES } from '../../../enums/user';
import auth from '../../middlewares/auth';
import { NotificationController } from './notification.controller';

const router = express.Router();

// Admin: shob notification (?page, ?limit, ?type=order|contact, ?isRead=true|false)
router.get(
  '/get-all',
  auth(USER_ROLES.ADMIN),
  NotificationController.getAllNotifications,
);

// Admin: shob notification read mark
router.patch(
  '/read-all',
  auth(USER_ROLES.ADMIN),
  NotificationController.markAllAsRead,
);

// Admin: ekta notification read mark
router.patch(
  '/read/:id',
  auth(USER_ROLES.ADMIN),
  NotificationController.markAsRead,
);

// Admin: notification delete
router.delete(
  '/delete/:id',
  auth(USER_ROLES.ADMIN),
  NotificationController.deleteNotification,
);

export const NotificationRoutes = router;
