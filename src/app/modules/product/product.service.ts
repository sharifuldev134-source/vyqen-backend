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
  // 1. Validate Category ID format
  if (!Types.ObjectId.isValid(payload.category)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Category ID format');
  }

  // 2. Run Category check and Cloudinary image upload concurrently in parallel
  const [categoryDoc, uploadedUrls] = await Promise.all([
    Category.findById(payload.category)
      .select('_id name displayOrder isActive')
      .lean(),
    files && files.length > 0
      ? uploadMultipleToCloudinary(files, 'vyqen/products')
      : Promise.resolve([]),
  ]);

  if (!categoryDoc) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Category does not exist');
  }

  // 3. Assemble images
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

  // 4. Create Product and increment Category designCount in parallel
  const [createdProduct] = await Promise.all([
    Product.create(payload),
    Category.findByIdAndUpdate(payload.category, {
      $inc: { designCount: 1 },
    }).exec(),
  ]);

  // 5. Build response without extra findById / populate database query
  const productData: any = createdProduct.toObject();
  productData.category = categoryDoc;

  return productData;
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
    if (!Types.ObjectId.isValid(category as string)) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Category ID format');
    }
    anyConditions.push({ category: new Types.ObjectId(category as string) });
  }

  // Filter by badge
  if (badge) {
    anyConditions.push({
      badge: { $regex: String(badge).trim(), $options: 'i' },
    });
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

  // Run find and countDocuments in parallel
  const [result, total] = await Promise.all([
    Product.find(whereConditions)
      .populate('category', 'name displayOrder isActive type')
      .sort(sortConditions)
      .skip(skip)
      .limit(size)
      .lean(),
    Product.countDocuments(whereConditions),
  ]);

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

const getProductsByCategoryFromDB = async (
  categoryId: string,
  query: Record<string, unknown>,
) => {
  if (!Types.ObjectId.isValid(categoryId)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Category ID format');
  }

  const category = await Category.findById(categoryId)
    .select('_id name displayOrder isActive')
    .lean();
  if (!category) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Category not found');
  }

  // Reuse the same search / price / badge / stock filters + pagination.
  // The path param always wins over any ?category= in the query string.
  const result = await getAllProductsFromDB({ ...query, category: categoryId });

  return { ...result, category };
};

const getSingleProductFromDB = async (id: string): Promise<IProduct | null> => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Product ID format');
  }

  const result = await Product.findById(id)
    .populate('category', 'name displayOrder isActive')
    .lean();

  if (!result) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Product not found');
  }

  return result as IProduct;
};

const updateProductToDB = async (
  id: string,
  payload: Partial<IProduct>,
  files: Express.Multer.File[],
): Promise<IProduct | null> => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Product ID format');
  }

  // Run initial existing product check and image upload in parallel
  const [isExist, uploadedUrls] = await Promise.all([
    Product.findById(id).select('category images').lean(),
    files && files.length > 0
      ? uploadMultipleToCloudinary(files, 'vyqen/products')
      : Promise.resolve([]),
  ]);

  if (!isExist) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Product not found');
  }

  // If category is changing, update designCount in parallel
  if (
    payload.category &&
    payload.category.toString() !== isExist.category.toString()
  ) {
    if (!Types.ObjectId.isValid(payload.category)) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Category ID format');
    }
    const isNewCategoryExist = await Category.findById(payload.category)
      .select('_id')
      .lean();
    if (!isNewCategoryExist) {
      throw new ApiError(StatusCodes.NOT_FOUND, 'New category does not exist');
    }

    await Promise.all([
      Category.findByIdAndUpdate(isExist.category, {
        $inc: { designCount: -1 },
      }).exec(),
      Category.findByIdAndUpdate(payload.category, {
        $inc: { designCount: 1 },
      }).exec(),
    ]);
  }

  // Handle image deletions and updates
  let currentImages = [...(isExist.images || [])];

  // 1. If deleteImages is provided, remove those images
  const toDeleteImages = (payload as any).deleteImages;
  if (
    toDeleteImages &&
    Array.isArray(toDeleteImages) &&
    toDeleteImages.length > 0
  ) {
    const toDeleteSet = new Set(toDeleteImages);
    const removedFromList = currentImages.filter(img => toDeleteSet.has(img));
    currentImages = currentImages.filter(img => !toDeleteSet.has(img));

    // Delete removed images from Cloudinary in background
    if (removedFromList.length > 0) {
      Promise.all(
        removedFromList.map(imgUrl => {
          const publicId = getPublicIdFromUrl(imgUrl);
          return publicId ? deleteFromCloudinary(publicId) : Promise.resolve();
        }),
      ).catch(err => {
        console.error('Background Cloudinary delete error:', err);
      });
    }
  }

  // 2. If images array (kept images) is provided
  if (payload.images !== undefined) {
    const keptImages = Array.isArray(payload.images)
      ? payload.images
      : payload.images
        ? [payload.images]
        : [];

    // Background cleanup of any image not included in keptImages
    const keptSet = new Set(keptImages);
    const removedImages = currentImages.filter(img => !keptSet.has(img));
    if (removedImages.length > 0) {
      Promise.all(
        removedImages.map(imgUrl => {
          const publicId = getPublicIdFromUrl(imgUrl);
          return publicId ? deleteFromCloudinary(publicId) : Promise.resolve();
        }),
      ).catch(err => {
        console.error('Background Cloudinary delete error:', err);
      });
    }

    payload.images = [...keptImages, ...uploadedUrls];
  } else if (uploadedUrls.length > 0) {
    payload.images = [...currentImages, ...uploadedUrls];
  } else if (toDeleteImages) {
    payload.images = currentImages;
  }

  // Ensure product still has at least 1 image
  if (payload.images !== undefined && payload.images.length === 0) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'Product must have at least one image',
    );
  }

  delete (payload as any).deleteImages;

  // stockQuantity change hole inStock auto set
  if (payload.stockQuantity !== undefined) {
    payload.stockQuantity = Number(payload.stockQuantity);
    payload.inStock = payload.stockQuantity > 0;
  }

  const result = await Product.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  })
    .populate('category', 'name displayOrder isActive')
    .lean();

  return result as IProduct;
};

const updateProductStatusToDB = async (
  id: string,
  payload: { badge?: string; inStock?: boolean },
): Promise<IProduct> => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Product ID format');
  }

  const update: Record<string, unknown> = {};
  if (payload.badge !== undefined) update.badge = String(payload.badge).trim();
  if (payload.inStock !== undefined) update.inStock = payload.inStock;

  if (Object.keys(update).length === 0) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Provide badge or inStock');
  }

  const result = await Product.findByIdAndUpdate(
    id,
    { $set: update },
    { new: true, runValidators: true },
  )
    .populate('category', 'name displayOrder isActive')
    .lean();

  if (!result) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Product not found');
  }

  return result as IProduct;
};

const deleteProductFromDB = async (id: string): Promise<IProduct | null> => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Product ID format');
  }

  const isExist = await Product.findById(id).lean();
  if (!isExist) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Product not found');
  }

  // Delete product and update Category count in parallel
  const deleteTasks: Promise<any>[] = [Product.findByIdAndDelete(id)];

  if (isExist.category) {
    deleteTasks.push(
      Category.findByIdAndUpdate(isExist.category, {
        $inc: { designCount: -1 },
      }).exec(),
    );
  }

  await Promise.all(deleteTasks);

  // Clean up images in Cloudinary asynchronously in background (won't block response)
  if (isExist.images && isExist.images.length > 0) {
    Promise.all(
      isExist.images.map(imgUrl => {
        const publicId = getPublicIdFromUrl(imgUrl);
        return publicId ? deleteFromCloudinary(publicId) : Promise.resolve();
      }),
    ).catch(err => {
      console.error('Background Cloudinary cleanup error:', err);
    });
  }

  return isExist as IProduct;
};

const getProductStatsFromDB = async () => {
  const [stats] = await Product.aggregate([
    {
      $group: {
        _id: null,
        totalProducts: { $sum: 1 },
        inStockCount: { $sum: { $cond: ['$inStock', 1, 0] } },
        outOfStockCount: { $sum: { $cond: ['$inStock', 0, 1] } },
        averagePrice: { $avg: '$price' },
      },
    },
  ]);

  return {
    totalProducts: stats?.totalProducts ?? 0,
    inStockCount: stats?.inStockCount ?? 0,
    outOfStockCount: stats?.outOfStockCount ?? 0,
    averagePrice: Number((stats?.averagePrice ?? 0).toFixed(2)),
  };
};

export const ProductService = {
  getProductStatsFromDB,
  createProductToDB,
  getAllProductsFromDB,
  getProductsByCategoryFromDB,
  getSingleProductFromDB,
  updateProductToDB,
  updateProductStatusToDB,
  deleteProductFromDB,
};
