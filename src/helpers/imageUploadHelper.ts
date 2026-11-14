import { UploadApiResponse, v2 as cloudinary } from 'cloudinary';
import dotenv from 'dotenv';
import multer from 'multer';

dotenv.config();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export default cloudinary;

// store file in memory as a buffer, so we can stream it to Cloudinary
const storage = multer.memoryStorage();

export const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
});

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
