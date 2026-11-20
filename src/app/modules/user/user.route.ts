import express from 'express';
import { USER_ROLES } from '../../../enums/user';
import auth from '../../middlewares/auth';
import { uploadImages } from '../../../helpers/imageUploadHelper';
import { UserController } from './user.controller';
const router = express.Router();

router.patch(
  '/update-profile',
  auth(USER_ROLES.ADMIN),
  uploadImages, // multipart: image file (any field name) + name/phone/address
  UserController.updateProfile,
);

router.get(
  '/get-user-details',
  auth(USER_ROLES.ADMIN),
  UserController.getUserProfile,
);

export const UserRoutes = router;
