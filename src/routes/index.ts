import express from 'express';
import { AuthRoutes } from '../app/modules/auth/auth.route';
import { CategoryRoutes } from '../app/modules/category/category.route';
import { OrderRoutes } from '../app/modules/order/order.route';
import { ProductRoutes } from '../app/modules/product/product.route';
import { UserRoutes } from '../app/modules/user/user.route';
import { DashboardRoutes } from '../app/modules/dashboard/dashboard.route';
import { ContactusRoutes } from '../app/modules/contactus/contactus.route';
import { SettingRoutes } from '../app/modules/setting/setting.route';
import { NotificationRoutes } from '../app/modules/notification/notification.route';

const router = express.Router();

const apiRoutes = [
  { path: '/user', route: UserRoutes },
  { path: '/auth', route: AuthRoutes },
  { path: '/category', route: CategoryRoutes },
  { path: '/product', route: ProductRoutes },
  { path: '/order', route: OrderRoutes },
  { path: '/contactus', route: ContactusRoutes },
  { path: '/dashboard', route: DashboardRoutes },
  { path: '/setting', route: SettingRoutes },
  { path: '/notification', route: NotificationRoutes },
];

apiRoutes.forEach(route => router.use(route.path, route.route));

export default router;
