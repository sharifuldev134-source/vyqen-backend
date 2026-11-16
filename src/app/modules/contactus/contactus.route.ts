import express from 'express';
import { USER_ROLES } from '../../../enums/user';
import auth from '../../middlewares/auth';
import { ContactusController } from './contactus.controller';

const router = express.Router();

// Customer creates an inquiry / message from "Get In Touch"
router.post('/create', ContactusController.createInquiry);

// Admin retrieves all inquiries (with search, status filter)
router.get(
  '/get-all',
  auth(USER_ROLES.ADMIN),
  ContactusController.getAllInquiries,
);

// Admin retrieves single inquiry
router.get(
  '/get-single/:id',
  auth(USER_ROLES.ADMIN),
  ContactusController.getSingleInquiry,
);

// Admin updates inquiry status ('new' | 'contacted' | 'resolved')
router.patch(
  '/update/:id',
  auth(USER_ROLES.ADMIN),
  ContactusController.updateInquiry,
);

// Admin deletes an inquiry
router.delete(
  '/delete/:id',
  auth(USER_ROLES.ADMIN),
  ContactusController.deleteInquiry,
);

export const ContactusRoutes = router;
