import { UploadApiResponse, v2 as cloudinary } from 'cloudinary';
import dotenv from 'dotenv';
import { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import multer from 'multer';
import ApiError from '../errors/ApiError';

dotenv.config();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export default cloudinary;

// store file in memory as a buffer, so we can stream it to Cloudinary
const storage = multer.memoryStorage();

const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
];
export const MAX_PRODUCT_IMAGES = 10;

export const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: MAX_PRODUCT_IMAGES }, // 10MB each
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) return cb(null, true);
    cb(
      new ApiError(
        StatusCodes.BAD_REQUEST,
        'Only JPG, PNG, WEBP, GIF or AVIF images are allowed',
      ),
    );
  },
});

// Accepts images under ANY field name (images, image, files, images[] ...),
// so drag & drop uploads from the frontend don't fail on field naming.
// Multer errors are converted to clean 400 responses.
export const uploadImages = (req: Request, res: Response, next: NextFunction) => {
  upload.any()(req, res, (err: unknown) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      const messages: Record<string, string> = {
        LIMIT_FILE_SIZE: 'Each image must be 10MB or smaller',
        LIMIT_FILE_COUNT: `Maximum ${MAX_PRODUCT_IMAGES} images allowed`,
        LIMIT_UNEXPECTED_FILE: `Maximum ${MAX_PRODUCT_IMAGES} images allowed`,
      };
      return next(
        new ApiError(
          StatusCodes.BAD_REQUEST,
          messages[err.code] || err.message,
        ),
      );
    }
    next(err);
  });
};

export const uploadToCloudinary = (
  fileBuffer: Buffer,
  folder = 'uploads',
): Promise<UploadApiResponse> => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        quality: 'auto',
        fetch_format: 'auto',
      },
      (error, result) => {
        if (error) return reject(error);
        if (!result) return reject(new Error('No result from Cloudinary'));
        resolve(result);
      },
    );

    stream.end(fileBuffer);
  });
};

export const uploadMultipleToCloudinary = async (
  files: Express.Multer.File[],
  folder = 'uploads',
): Promise<string[]> => {
  if (!files || files.length === 0) return [];
  const uploadPromises = files.map(file =>
    uploadToCloudinary(file.buffer, folder),
  );
  const results = await Promise.all(uploadPromises);
  return results.map(result => result.secure_url);
};

export const getPublicIdFromUrl = (url: string): string | null => {
  try {
    const splitUpload = url.split('/upload/');
    if (splitUpload.length < 2) return null;
    const afterUpload = splitUpload[1];
    const withoutVersion = afterUpload.replace(/^v\d+\//, '');
    const publicId = withoutVersion.substring(
      0,
      withoutVersion.lastIndexOf('.'),
    );
    return publicId || null;
  } catch {
    return null;
  }
};

export const deleteFromCloudinary = async (publicId: string) => {
  try {
    await cloudinary.uploader.destroy(publicId);
  } catch (error) {
    console.error('Failed to delete old image from Cloudinary:', error);
  }
};
