import { StatusCodes } from 'http-status-codes';
import { Types } from 'mongoose';
import ApiError from '../../../errors/ApiError';
import { NotificationService } from '../notification/notification.service';
import { Product } from '../product/product.model';
import { IOrder } from './order.interface';
import { calculatePricing, DELIVERY_CHARGES } from './order.constant';
import { Order } from './order.model';

const MAX_PAGE_SIZE = 100;
const MAX_ORDER_NUMBER_RETRY = 3;

// Only these fields can be used for sorting (prevents sorting on unindexed/arbitrary fields)
const SORTABLE_FIELDS: Record<string, string> = {
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  orderNumber: 'orderNumber',
  totalAmount: 'pricing.totalAmount',
};

const PRODUCT_POPULATE = {
  path: 'items.productId',
  select: 'title images price',
  strictPopulate: false,
};

// Escape user input before using it in $regex (prevents regex injection / ReDoS)
const escapeRegex = (value: string) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const toDate = (value: unknown, endOfDay = false): Date | null => {
  const raw = String(value).trim();
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return null;
  // "2026-11-16" style (date only) -> include the whole day for endDate
  if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    date.setUTCHours(23, 59, 59, 999);
  }
  return date;
};

const generateOrderNumber = (): string => {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomSuffix = Math.floor(100000 + Math.random() * 900000);
  return `VYQ-${dateStr}-${randomSuffix}`;
};

type StockItem = { productId: Types.ObjectId | string; quantity: number };

// Stock ferot dey (order fail / cancel hole)
const restoreStock = async (items: StockItem[]) => {
  if (!items.length) return;
  await Product.bulkWrite(
    items.map(item => ({
      updateOne: {
        filter: { _id: item.productId },
        update: [
          {
            $set: {
              stockQuantity: {
                $add: [{ $ifNull: ['$stockQuantity', 0] }, item.quantity],
              },
              inStock: true,
            },
          },
        ],
      },
    })),
  );
};

// Atomic vabe stock komay. Kono product-e jothesto stock na thakle
// age koma product-gulo rollback kore error dey.
const reserveStock = async (
  items: StockItem[],
  titles: Map<string, string>,
) => {
  const reserved: StockItem[] = [];
  for (const item of items) {
    const updated = await Product.findOneAndUpdate(
      {
        _id: item.productId,
        inStock: true,
        stockQuantity: { $gte: item.quantity },
      },
      [
        {
          $set: {
            stockQuantity: { $subtract: ['$stockQuantity', item.quantity] },
            inStock: { $gt: [{ $subtract: ['$stockQuantity', item.quantity] }, 0] },
          },
        },
      ],
      { new: true, projection: { _id: 1 } },
    ).lean();

    if (!updated) {
      await restoreStock(reserved);
      throw new ApiError(
        StatusCodes.BAD_REQUEST,
        `"${titles.get(String(item.productId)) ?? 'Product'}" is out of stock or does not have enough quantity`,
      );
    }
    reserved.push(item);
  }
};

const createOrderToDB = async (payload: IOrder): Promise<IOrder> => {
  if (!payload.items || payload.items.length === 0) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'Order must contain at least one item',
    );
  }

  // Validate ids + merge duplicate products (same product sent twice)
  const mergedItems = new Map<string, (typeof payload.items)[number]>();
  for (const item of payload.items) {
    const pid = String(item.productId);
    if (!Types.ObjectId.isValid(pid)) {
      throw new ApiError(
        StatusCodes.BAD_REQUEST,
        `Invalid Product ID format: ${pid}`,
      );
    }
    const existing = mergedItems.get(pid);
    if (existing) {
      existing.quantity += item.quantity;
    } else {
      mergedItems.set(pid, { ...item });
    }
  }

  const productIds = [...mergedItems.keys()];

  const existingProducts = await Product.find({ _id: { $in: productIds } })
    .select('_id title images price inStock stockQuantity')
    .lean();

  if (existingProducts.length !== productIds.length) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'One or more products in the order do not exist',
    );
  }

  const productMap = new Map(existingProducts.map(p => [String(p._id), p]));

  // Quick pre-check (final check atomic vabe reserveStock-e hoy)
  for (const [pid, item] of mergedItems) {
    const product = productMap.get(pid)!;
    const available = product.stockQuantity ?? 0;
    if (product.inStock === false || available < item.quantity) {
      throw new ApiError(
        StatusCodes.BAD_REQUEST,
        available > 0
          ? `"${product.title}" has only ${available} item(s) in stock`
          : `"${product.title}" is out of stock`,
      );
    }
  }

  // Unit price always comes from DB (client price is never trusted)
  payload.items = [...mergedItems.entries()].map(([pid, item]) => ({
    ...item,
    price: productMap.get(pid)?.price ?? 0,
  }));

  // Pricing is calculated on the server:
  // totalAmount = subtotal (products only) - discount; deliveryCharge stays separate
  const subtotal = payload.items.reduce(
    (sum, item) => sum + (item.price ?? 0) * item.quantity,
    0,
  );
  if (!DELIVERY_CHARGES[payload.pricing?.deliveryArea]) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid delivery area');
  }
  payload.pricing = calculatePricing(
    subtotal,
    payload.pricing.deliveryArea,
    payload.pricing.discount,
    payload.pricing.promoCode,
  );

  // Order create-er age stock komano (fail hole rollback)
  const stockItems: StockItem[] = payload.items.map(i => ({
    productId: i.productId,
    quantity: i.quantity,
  }));
  await reserveStock(
    stockItems,
    new Map(existingProducts.map(p => [String(p._id), p.title])),
  );

  payload.orderStatus = payload.orderStatus || 'pending';
  payload.paymentStatus = payload.paymentStatus || 'unpaid';
  payload.paymentMethod = payload.paymentMethod || 'cod';

  // Retry on the (rare) duplicate orderNumber collision
  let created;
  for (let attempt = 1; ; attempt++) {
    try {
      payload.orderNumber = generateOrderNumber();
      created = await Order.create(payload);
      break;
    } catch (error: any) {
      const isDuplicateOrderNumber =
        error?.code === 11000 && error?.keyPattern?.orderNumber;
      if (!isDuplicateOrderNumber || attempt >= MAX_ORDER_NUMBER_RETRY) {
        // Order save fail -> stock ferot
        await restoreStock(stockItems);
        throw error;
      }
    }
  }

  // Admin notification save (await kori na, order response deri hobe na)
  void NotificationService.sendNotification({
    type: 'order',
    title: 'New order received',
    message: `${created.deliveryDestination?.fullName ?? 'A customer'} placed order #${created.orderNumber} (৳${created.pricing.totalAmount})`,
    refId: created._id,
  });

  // Build populated response from already-fetched products (no extra DB query)
  const order: any = created.toObject();
  order.items = order.items.map((item: any) => {
    const product = productMap.get(String(item.productId));
    return {
      ...item,
      productId: product
        ? {
            _id: product._id,
            title: product.title,
            images: product.images,
            price: product.price,
          }
        : item.productId,
    };
  });

  return order as IOrder;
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
  } = query;

  const where: Record<string, any> = {};

  if (searchTerm) {
    const search = escapeRegex(String(searchTerm).trim());
    if (search) {
      const regex = { $regex: search, $options: 'i' };
      where.$or = [
        { orderNumber: regex },
        { 'deliveryDestination.fullName': regex },
        { 'deliveryDestination.contactPhone': regex },
        { 'deliveryDestination.email': regex },
        { 'deliveryDestination.city': regex },
      ];
    }
  }

  // String() blocks operator injection like ?orderStatus[$ne]=x
  if (orderStatus) where.orderStatus = String(orderStatus);
  if (paymentStatus) where.paymentStatus = String(paymentStatus);
  if (deliveryArea) where['pricing.deliveryArea'] = String(deliveryArea);

  if (startDate || endDate) {
    const range: { $gte?: Date; $lte?: Date } = {};
    const from = startDate ? toDate(startDate) : null;
    const to = endDate ? toDate(endDate, true) : null;
    if (startDate && !from) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid startDate');
    }
    if (endDate && !to) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid endDate');
    }
    if (from) range.$gte = from;
    if (to) range.$lte = to;
    where.createdAt = range;
  }

  // Pagination
  const pages = Math.max(1, parseInt(page as string) || 1);
  const size = Math.min(
    MAX_PAGE_SIZE,
    Math.max(1, parseInt(limit as string) || 10),
  );
  const skip = (pages - 1) * size;

  // Sorting (whitelisted) + _id tie-breaker for stable pagination
  const sortField = SORTABLE_FIELDS[String(sortBy)] || 'createdAt';
  const sort: Record<string, 1 | -1> = {
    [sortField]: sortOrder === 'asc' ? 1 : -1,
    _id: -1,
  };

  const hasFilter = Object.keys(where).length > 0;

  const [data, total] = await Promise.all([
    Order.find(where)
      .select('-__v')
      .populate(PRODUCT_POPULATE)
      .sort(sort)
      .skip(skip)
      .limit(size)
      .lean(),
    // metadata count is O(1) when there is no filter
    hasFilter
      ? Order.countDocuments(where)
      : Order.estimatedDocumentCount(),
  ]);

  return {
    meta: {
      page: pages,
      limit: size,
      total,
      totalPage: Math.ceil(total / size),
    },
    data,
  };
};

const getSingleOrderFromDB = async (id: string): Promise<IOrder> => {
  // ObjectId and orderNumber are mutually exclusive formats, so pick one
  // indexed lookup instead of an $or query.
  const filter = Types.ObjectId.isValid(id)
    ? { _id: id }
    : { orderNumber: String(id).trim() };

  const result = await Order.findOne(filter)
    .select('-__v')
    .populate(PRODUCT_POPULATE)
    .lean();

  if (!result) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Order not found');
  }

  return result as IOrder;
};

// Turn nested partial objects into dot-notation so a partial update of
// deliveryDestination / pricing doesn't overwrite the whole sub-document.
const flattenNested = (
  prefix: string,
  value: Record<string, unknown> | undefined,
  target: Record<string, unknown>,
) => {
  if (!value) return;
  for (const [key, val] of Object.entries(value)) {
    if (val !== undefined) target[`${prefix}.${key}`] = val;
  }
};

// Order update + stock sync:
//  - non-cancelled -> cancelled : stock ferot
//  - cancelled -> onno status   : abar stock komano
const updateOrderWithStock = async (
  id: string,
  update: Record<string, unknown>,
) => {
  const newStatus = update.orderStatus as IOrder['orderStatus'] | undefined;

  if (!newStatus) {
    return Order.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true, runValidators: true },
    );
  }

  const current = await Order.findById(id).select('orderStatus items').lean();
  if (!current) return null;

  const wasCancelled = current.orderStatus === 'cancelled';
  const willCancel = newStatus === 'cancelled';

  if (wasCancelled === willCancel) {
    return Order.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true, runValidators: true },
    );
  }

  const stockItems: StockItem[] = current.items.map(i => ({
    productId: i.productId,
    quantity: i.quantity,
  }));

  if (!wasCancelled && willCancel) {
    // Status condition dile duibar cancel korle duibar stock ferot hobe na
    const result = await Order.findOneAndUpdate(
      { _id: id, orderStatus: { $ne: 'cancelled' } },
      { $set: update },
      { new: true, runValidators: true },
    );
    if (result) await restoreStock(stockItems);
    return result ?? Order.findById(id);
  }

  // cancelled -> active: age stock reserve, tarpor status update
  const products = await Product.find({
    _id: { $in: stockItems.map(i => i.productId) },
  })
    .select('_id title')
    .lean();
  await reserveStock(
    stockItems,
    new Map(products.map(p => [String(p._id), p.title])),
  );
  const result = await Order.findOneAndUpdate(
    { _id: id, orderStatus: 'cancelled' },
    { $set: update },
    { new: true, runValidators: true },
  );
  if (!result) {
    await restoreStock(stockItems);
    return Order.findById(id);
  }
  return result;
};

const updateOrderToDB = async (
  id: string,
  payload: Partial<IOrder>,
): Promise<IOrder> => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Order ID format');
  }

  // Whitelist updatable fields (items / orderNumber must never change here)
  const { orderStatus, paymentStatus, paymentMethod } = payload;
  const update: Record<string, unknown> = {};
  if (orderStatus) update.orderStatus = orderStatus;
  if (paymentStatus) update.paymentStatus = paymentStatus;
  if (paymentMethod) update.paymentMethod = paymentMethod;
  flattenNested('deliveryDestination', payload.deliveryDestination as any, update);

  // Pricing changes (area / discount / promo) -> recalculate charge + total
  if (payload.pricing) {
    const current = await Order.findById(id).select('pricing').lean();
    if (!current) {
      throw new ApiError(StatusCodes.NOT_FOUND, 'Order not found');
    }
    const area = payload.pricing.deliveryArea ?? current.pricing.deliveryArea;
    if (!DELIVERY_CHARGES[area]) {
      throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid delivery area');
    }
    flattenNested(
      'pricing',
      calculatePricing(
        current.pricing.subtotal,
        area,
        payload.pricing.discount ?? current.pricing.discount,
        payload.pricing.promoCode ?? current.pricing.promoCode,
      ) as any,
      update,
    );
  }

  if (Object.keys(update).length === 0) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'No valid fields to update');
  }

  const updated = await updateOrderWithStock(id, update);
  const result = updated
    ? await Order.findById(updated._id)
        .select('-__v')
        .populate(PRODUCT_POPULATE)
        .lean()
    : null;

  if (!result) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Order not found');
  }

  return result as IOrder;
};

const updateOrderStatusToDB = async (
  id: string,
  payload: Pick<Partial<IOrder>, 'orderStatus' | 'paymentStatus'>,
): Promise<IOrder> => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Order ID format');
  }

  const update: Record<string, unknown> = {};
  if (payload.orderStatus) update.orderStatus = payload.orderStatus;
  if (payload.paymentStatus) update.paymentStatus = payload.paymentStatus;

  if (Object.keys(update).length === 0) {
    throw new ApiError(
      StatusCodes.BAD_REQUEST,
      'Provide orderStatus or paymentStatus',
    );
  }

  const updated = await updateOrderWithStock(id, update);
  const result = updated
    ? await Order.findById(updated._id)
        .select('-__v')
        .populate(PRODUCT_POPULATE)
        .lean()
    : null;

  if (!result) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Order not found');
  }

  return result as IOrder;
};

const deleteOrderFromDB = async (id: string): Promise<IOrder> => {
  if (!Types.ObjectId.isValid(id)) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid Order ID format');
  }

  const result = await Order.findByIdAndDelete(id).lean();
  if (!result) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Order not found');
  }

  return result as IOrder;
};

// Per-day order stats: total, pending, completed (delivered), cancelled
// Query: ?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD (defaults to last 30 days)
const getDailyOrderStatsFromDB = async (query: Record<string, unknown>) => {
  const end = query.endDate ? new Date(query.endDate as string) : new Date();
  const start = query.startDate
    ? new Date(query.startDate as string)
    : new Date(end.getTime() - 29 * 24 * 60 * 60 * 1000);

  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    throw new ApiError(StatusCodes.BAD_REQUEST, 'Invalid date format');
  }
  start.setUTCHours(0, 0, 0, 0);
  end.setUTCHours(23, 59, 59, 999);

  return Order.aggregate([
    { $match: { createdAt: { $gte: start, $lte: end } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        totalOrders: { $sum: 1 },
        pendingOrders: {
          $sum: { $cond: [{ $eq: ['$orderStatus', 'pending'] }, 1, 0] },
        },
        completedOrders: {
          $sum: { $cond: [{ $eq: ['$orderStatus', 'delivered'] }, 1, 0] },
        },
        cancelledOrders: {
          $sum: { $cond: [{ $eq: ['$orderStatus', 'cancelled'] }, 1, 0] },
        },
        // paymentStatus paid order-er per day total amount
        revenue: {
          $sum: {
            $cond: [
              { $eq: ['$paymentStatus', 'paid'] },
              '$pricing.totalAmount',
              0,
            ],
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        date: '$_id',
        totalOrders: 1,
        pendingOrders: 1,
        completedOrders: 1,
        cancelledOrders: 1,
        revenue: 1,
      },
    },
    { $sort: { date: -1 } },
  ]);
};

export const OrderService = {
  getDailyOrderStatsFromDB,
  createOrderToDB,
  getAllOrdersFromDB,
  getSingleOrderFromDB,
  updateOrderToDB,
  updateOrderStatusToDB,
  deleteOrderFromDB,
};
