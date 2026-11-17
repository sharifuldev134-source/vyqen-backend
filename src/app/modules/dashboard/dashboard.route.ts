import express from 'express';
import { USER_ROLES } from '../../../enums/user';
import auth from '../../middlewares/auth';
import { DashboardController } from './dashboard.controller';

const router = express.Router();

// Dashboard overview (Admin only)
router.get('/overview', auth(USER_ROLES.ADMIN), DashboardController.getOverview);

// Recent orders list (Admin only) - ?limit=10 (max 50)
router.get(
  '/recent-orders',
  auth(USER_ROLES.ADMIN),
  DashboardController.getRecentOrders,
);

// Recent contact-us messages (Admin only) - ?limit=10 (max 50)
router.get(
  '/recent-contacts',
  auth(USER_ROLES.ADMIN),
  DashboardController.getRecentContacts,
);

export const DashboardRoutes = router;
