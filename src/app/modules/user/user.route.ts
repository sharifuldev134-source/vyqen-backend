import express, { NextFunction, Request, Response } from 'express';
import { USER_ROLES } from '../../../enums/user';
import auth from '../../middlewares/auth';
import fileUploadHandler from '../../middlewares/fileUploadHandler';
import { UserController } from './user.controller';
import { UserValidation } from './user.validation';
const router = express.Router();




router.patch(
  '/update-profile',
  fileUploadHandler,
  auth(USER_ROLES.ADMIN),
  (req: Request, res: Response, next: NextFunction) => {
    if (req.body.data) {
      req.body = UserValidation.updateZodSchema.parse(
        JSON.parse(req.body.data),
      );
    }
    return UserController.updateProfile(req, res, next);
  },
);



router.get(
  '/get-user-details',
  auth(USER_ROLES.ADMIN),
  UserController.getUserProfile,
);

export const UserRoutes = router;
