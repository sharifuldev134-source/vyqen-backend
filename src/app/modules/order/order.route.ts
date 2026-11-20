import express from 'express';
import { USER_ROLES } from '../../../enums/user';
import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { OrderController } from './order.controller';
import { OrderValidation } from './order.validation';

const router = express.Router();

// Create order (Customer / Guest checkout)
router.post(
  '/create',
  validateRequest(OrderValidation.createOrderZodSchema),
  OrderController.createOrder,
);

// Get all orders (Admin only, with filters, search, pagination)
router.get('/get-all', auth(USER_ROLES.ADMIN), OrderController.getAllOrders);

// Daily order stats (Admin only) - must be before /get-single/:id
router.get(
  '/daily-stats',
  auth(USER_ROLES.ADMIN),
  OrderController.getDailyOrderStats,
);

// Get single order by ID or orderNumber
router.get('/get-single/:id', OrderController.getSingleOrder);

// Update order status, payment status, or details (Admin only)
router.patch(
  '/update/:id',
  auth(USER_ROLES.ADMIN),
  validateRequest(OrderValidation.updateOrderZodSchema),
  OrderController.updateOrder,
);

// Update only orderStatus and/or paymentStatus (Admin only)
router.patch(
  '/update-status/:id',
  auth(USER_ROLES.ADMIN),
  validateRequest(OrderValidation.updateOrderStatusZodSchema),
  OrderController.updateOrderStatus,
);

// Delete order (Admin only)
router.delete(
  '/delete/:id',
  auth(USER_ROLES.ADMIN),
  OrderController.deleteOrder,
);

export const OrderRoutes = router;
