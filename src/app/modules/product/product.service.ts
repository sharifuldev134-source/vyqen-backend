import { StatusCodes } from 'http-status-codes';
import { Types } from 'mongoose';
import ApiError from '../../../errors/ApiError';
import {
  deleteFromCloudinary,
  getPublicIdFromUrl,
  uploadMultipleToCloudinary,
} from '../../../helpers/imageUploadHelper';
import { Category } from '../category/category.model';
import { IProduct } from './product.interface';
import { Product } from './product.model';

const createProductToDB = async (
  payload: IProduct,
  files: Express.Multer.File[],
): Promise<IProduct> => {
  // Validate category
  if (!Types.ObjectId.isValid(payload.category)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Category ID format');
  }

  const isCategoryExist = await Category.findById(payload.category);
  if (!isCategoryExist) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Category does not exist');
  }

  // Upload files to Cloudinary if provided
  let uploadedUrls: string[] = [];
  if (files && files.length > 0) {
    uploadedUrls = await uploadMultipleToCloudinary(files, 'vyqen/products');
  }

  const existingImages = Array.isArray(payload.images)
    ? payload.images
    : payload.images
      ? [payload.images]
      : [];

  payload.images = [...existingImages, ...uploadedUrls];

  if (!payload.images || payload.images.length === 0) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'At least one product image is required',
    );
  }

  const result = await Product.create(payload);

  // Increment designCount in Category
  await Category.findByIdAndUpdate(payload.category, {
    $inc: { designCount: 1 },
  });

  const populatedResult = await Product.findById(result._id).populate(
    'category',
    'name displayOrder isActive',
  );

  return populatedResult || result;
};

const getAllProductsFromDB = async (query: Record<string, unknown>) => {
  const {
    page,
    limit,
    searchTerm,
    sortBy,
    sortOrder,
    category,
    badge,
    inStock,
    minPrice,
    maxPrice,
    ...filterData
  } = query;

  const anyConditions: any[] = [];

  // Search by searchTerm
  if (searchTerm) {
    const searchRegex = String(searchTerm).trim();
    anyConditions.push({
      $or: [
        { title: { $regex: searchRegex, $options: 'i' } },
        { shortDescription: { $regex: searchRegex, $options: 'i' } },
        { fullDescription: { $regex: searchRegex, $options: 'i' } },
        { badge: { $regex: searchRegex, $options: 'i' } },
      ],
    });
  }

  // Filter by category
  if (category) {
    if (Types.ObjectId.isValid(category as string)) {
      anyConditions.push({ category: new Types.ObjectId(category as string) });
    }
  }

  // Filter by badge
  if (badge) {
    anyConditions.push({ badge: { $regex: String(badge).trim(), $options: 'i' } });
  }

  // Filter by inStock
  if (inStock !== undefined && inStock !== '') {
    const stockBool = inStock === 'true' || inStock === true;
    anyConditions.push({ inStock: stockBool });
  }

  // Price range filter
  if (minPrice !== undefined || maxPrice !== undefined) {
    const priceCondition: { $gte?: number; $lte?: number } = {};
    if (minPrice !== undefined && minPrice !== '') {
      priceCondition.$gte = Number(minPrice);
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      priceCondition.$lte = Number(maxPrice);
    }
    anyConditions.push({ price: priceCondition });
  }

  // Other exact match filters
  if (Object.keys(filterData).length > 0) {
    const filterConditions = Object.entries(filterData).map(
      ([field, value]) => ({
        [field]: value,
      }),
    );
    anyConditions.push({ $and: filterConditions });
  }

  const whereConditions =
    anyConditions.length > 0 ? { $and: anyConditions } : {};

  // Pagination setup
  const pages = Math.max(1, parseInt(page as string) || 1);
  const size = Math.max(1, parseInt(limit as string) || 10);
  const skip = (pages - 1) * size;

  // Sorting setup
  const sortConditions: { [key: string]: 1 | -1 } = {};
  if (sortBy) {
    sortConditions[sortBy as string] = sortOrder === 'desc' ? -1 : 1;
  } else {
    sortConditions['createdAt'] = -1;
  }

  const result = await Product.find(whereConditions)
    .populate('category', 'name displayOrder isActive')
    .sort(sortConditions)
    .skip(skip)
    .limit(size)
    .lean();

  const total = await Product.countDocuments(whereConditions);

  return {
    meta: {
      page: pages,
      limit: size,
      total,
      totalPage: Math.ceil(total / size),
    },
    data: result,
  };
};

const getSingleProductFromDB = async (id: string): Promise<IProduct | null> => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Product ID format');
  }

  const result = await Product.findById(id).populate(
    'category',
    'name displayOrder isActive',
  );

  if (!result) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Product not found');
  }

  return result;
};

const updateProductToDB = async (
  id: string,
  payload: Partial<IProduct>,
  files: Express.Multer.File[],
): Promise<IProduct | null> => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Product ID format');
  }

  const isExist = await Product.findById(id);
  if (!isExist) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Product not found');
  }

  // If category is changing, update designCount
  if (
    payload.category &&
    payload.category.toString() !== isExist.category.toString()
  ) {
    if (!Types.ObjectId.isValid(payload.category)) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Category ID format');
    }
    const isNewCategoryExist = await Category.findById(payload.category);
    if (!isNewCategoryExist) {
      throw new ApiError(StatusCodes.NOT_FOUND, 'New category does not exist');
    }

    // Decrement old category count, increment new category count
    await Category.findByIdAndUpdate(isExist.category, {
      $inc: { designCount: -1 },
    });
    await Category.findByIdAndUpdate(payload.category, {
      $inc: { designCount: 1 },
    });
  }

  // Handle uploaded images
  let uploadedUrls: string[] = [];
  if (files && files.length > 0) {
    uploadedUrls = await uploadMultipleToCloudinary(files, 'vyqen/products');
  }

  if (payload.images !== undefined) {
    const existingImages = Array.isArray(payload.images)
      ? payload.images
      : payload.images
        ? [payload.images]
        : [];
    payload.images = [...existingImages, ...uploadedUrls];
  } else if (uploadedUrls.length > 0) {
    payload.images = [...isExist.images, ...uploadedUrls];
  }

  const result = await Product.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  }).populate('category', 'name displayOrder isActive');

  return result;
};

const deleteProductFromDB = async (id: string): Promise<IProduct | null> => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Product ID format');
  }

  const isExist = await Product.findById(id);
  if (!isExist) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Product not found');
  }

  // Delete images from Cloudinary
  if (isExist.images && isExist.images.length > 0) {
    for (const imgUrl of isExist.images) {
      const publicId = getPublicIdFromUrl(imgUrl);
      if (publicId) {
        await deleteFromCloudinary(publicId);
      }
    }
  }

  // Decrement category designCount
  if (isExist.category) {
    await Category.findByIdAndUpdate(isExist.category, {
      $inc: { designCount: -1 },
    });
  }

  const result = await Product.findByIdAndDelete(id);
  return result;
};

export const ProductService = {
  createProductToDB,
  getAllProductsFromDB,
  getSingleProductFromDB,
  updateProductToDB,
  deleteProductFromDB,
};
