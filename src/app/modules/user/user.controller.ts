import { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { UserService } from './user.service';
import { uploadToCloudinary } from '../../../helpers/imageUploadHelper';

const getUserProfile = catchAsync(async (req: Request, res: Response) => {
  const user = req.user;
  const result = await UserService.getUserProfileFromDB(user);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Profile data retrieved successfully',
    data: result,
  });
});

const updateProfile = catchAsync(
  async (req: Request, res: Response, next: NextFunction) => {
    const user = req.user;

    // Shudhu allowed field gulo nibo (role, email, password etc. noy)
    const { name, phone, address } = req.body ?? {};
    const value: Record<string, unknown> = {
      ...(name !== undefined && { name }),
      ...(phone !== undefined && { phone }),
      ...(address !== undefined && { address }),
    };

    // Image Cloudinary-te upload hobe (Vercel-e local disk use kora jay na)
    const files = Array.isArray(req.files) ? req.files : [];
    if (files.length > 0) {
      const uploaded = await uploadToCloudinary(files[0].buffer, 'profiles');
      value.image = uploaded.secure_url;
    }

    const result = await UserService.updateProfileToDB(user, value);

    sendResponse(res, {
      success: true,
      statusCode: StatusCodes.OK,
      message: 'Profile updated successfully',
      data: result,
    });
  },
);

export const UserController = {
  getUserProfile,
  updateProfile,
};
