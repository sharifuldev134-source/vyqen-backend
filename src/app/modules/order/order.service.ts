import { StatusCodes } from 'http-status-codes';
import { Types } from 'mongoose';
import ApiError from '../../../errors/ApiError';
import { Product } from '../product/product.model';
import { IOrder } from './order.interface';
import { Order } from './order.model';

const generateOrderNumber = (): string => {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `VYQ-${dateStr}-${randomSuffix}`;
};

const createOrderToDB = async (payload: IOrder): Promise<IOrder> => {
  // Validate items
  if (!payload.items || payload.items.length === 0) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'Order must contain at least one item',
    );
  }

  // Validate all productIds
  const productIds = payload.items.map(item => item.productId);
  for (const pid of productIds) {
    if (!Types.ObjectId.isValid(pid)) {
      throw new ApiError(
        StatusCodes.BAD_REQUEST,
        `Invalid Product ID format: ${pid}`,
      );
    }
  }

  // Check product existence and fetch current prices
  const existingProducts = await Product.find({
    _id: { $in: productIds },
  })
    .select('_id title price inStock')
    .lean();

  if (existingProducts.length !== productIds.length) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'One or more products in the order do not exist',
    );
  }

  const productPriceMap = new Map(
    existingProducts.map(p => [p._id.toString(), p.price]),
  );

  // Set unit price on each item snapshot
  payload.items = payload.items.map(item => ({
    ...item,
    price: item.price ?? productPriceMap.get(item.productId.toString()) ?? 0,
  }));

  // Auto-generate unique order number
  payload.orderNumber = generateOrderNumber();

  // Set default statuses if not provided
  payload.orderStatus = payload.orderStatus || 'pending';
  payload.paymentStatus = payload.paymentStatus || 'unpaid';
  payload.paymentMethod = payload.paymentMethod || 'cod';

  const result = await Order.create(payload);

  const populatedResult = await Order.findById(result._id)
    .populate({
      path: 'items.productId',
      select: 'title images price',
      strictPopulate: false,
    })
    .lean();

  return populatedResult || (result.toObject() as IOrder);
};

const getAllOrdersFromDB = async (query: Record<string, unknown>) => {
  const {
    page,
    limit,
    searchTerm,
    sortBy,
    sortOrder,
    orderStatus,
    paymentStatus,
    deliveryArea,
    startDate,
    endDate,
    ...filterData
  } = query;

  const anyConditions: any[] = [];

  // Search by searchTerm
  if (searchTerm) {
    const searchRegex = String(searchTerm).trim();
    anyConditions.push({
      $or: [
        { orderNumber: { $regex: searchRegex, $options: 'i' } },
        {
          'deliveryDestination.fullName': {
            $regex: searchRegex,
            $options: 'i',
          },
        },
        {
          'deliveryDestination.contactPhone': {
            $regex: searchRegex,
            $options: 'i',
          },
        },
        { 'deliveryDestination.email': { $regex: searchRegex, $options: 'i' } },
        { 'deliveryDestination.city': { $regex: searchRegex, $options: 'i' } },
      ],
    });
  }

  // Filter by orderStatus
  if (orderStatus) {
    anyConditions.push({ orderStatus });
  }

  // Filter by paymentStatus
  if (paymentStatus) {
    anyConditions.push({ paymentStatus });
  }

  // Filter by deliveryArea
  if (deliveryArea) {
    anyConditions.push({ 'pricing.deliveryArea': deliveryArea });
  }

  // Date range filter
  if (startDate || endDate) {
    const dateCondition: { $gte?: Date; $lte?: Date } = {};
    if (startDate) {
      dateCondition.$gte = new Date(startDate as string);
    }
    if (endDate) {
      dateCondition.$lte = new Date(endDate as string);
    }
    anyConditions.push({ createdAt: dateCondition });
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
    sortConditions[sortBy as string] = sortOrder === 'asc' ? 1 : -1;
  } else {
    sortConditions['createdAt'] = -1;
  }

  // Parallel find and count queries
  const [result, total] = await Promise.all([
    Order.find(whereConditions)
      .populate({
        path: 'items.productId',
        select: 'title images price',
        strictPopulate: false,
      })
      .sort(sortConditions)
      .skip(skip)
      .limit(size)
      .lean(),
    Order.countDocuments(whereConditions),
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

const getSingleOrderFromDB = async (id: string): Promise<IOrder | null> => {
  const query = Types.ObjectId.isValid(id)
    ? { $or: [{ _id: id }, { orderNumber: id }] }
    : { orderNumber: id };

  const result = await Order.findOne(query)
    .populate({
      path: 'items.productId',
      select: 'title images price',
      strictPopulate: false,
    })
    .lean();

  if (!result) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Order not found');
  }

  return result as IOrder;
};

const updateOrderToDB = async (
  id: string,
  payload: Partial<IOrder>,
): Promise<IOrder | null> => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Order ID format');
  }

  const isExist = await Order.findById(id).lean();
  if (!isExist) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Order not found');
  }

  const result = await Order.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  })
    .populate({
      path: 'items.productId',
      select: 'title images price',
      strictPopulate: false,
    })
    .lean();

  return result as IOrder;
};

const deleteOrderFromDB = async (id: string): Promise<IOrder | null> => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Order ID format');
  }

  const isExist = await Order.findById(id).lean();
  if (!isExist) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Order not found');
  }

  const result = await Order.findByIdAndDelete(id).lean();
  return result as IOrder;
};

export const OrderService = {
  createOrderToDB,
  getAllOrdersFromDB,
  getSingleOrderFromDB,
  updateOrderToDB,
  deleteOrderFromDB,
};
