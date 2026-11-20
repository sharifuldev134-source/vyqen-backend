import { inquiry } from '../contactus/contactus.model';
import { Order } from '../order/order.model';
import { Product } from '../product/product.model';

const RECENT_ORDER_LIMIT = 10;

const getRecentOrdersFromDB = async (limit?: unknown) => {
  const parsed = Number(limit);
  const size =
    Number.isInteger(parsed) && parsed > 0
      ? Math.min(parsed, 50)
      : RECENT_ORDER_LIMIT;

  return Order.find()
    .select(
      'orderNumber deliveryDestination.fullName deliveryDestination.contactPhone pricing.totalAmount items orderStatus paymentStatus createdAt',
    )
    .populate({
      path: 'items.productId',
      select: 'title images',
      strictPopulate: false,
    })
    .sort({ createdAt: -1 })
    .limit(size)
    .lean();
};

const getRecentContactsFromDB = async (limit?: unknown) => {
  const parsed = Number(limit);
  const size =
    Number.isInteger(parsed) && parsed > 0
      ? Math.min(parsed, 50)
      : RECENT_ORDER_LIMIT;

  return inquiry.find({ status: 'new' }).sort({ createdAt: -1 }).limit(size).lean();
};

const getOverviewFromDB = async () => {
  const [revenueAgg, statusAgg, totalProducts] = await Promise.all([
    Order.aggregate([
      {
        $group: {
          _id: null,
          // delivered হয়নি এমন order (cancelled বাদে)
          totalOrderAmount: {
            $sum: {
              $cond: [
                { $in: ['$orderStatus', ['delivered', 'cancelled']] },
                0,
                '$pricing.totalAmount',
              ],
            },
          },
          // paymentStatus paid
          deliveredAmount: {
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
    ]),
    Order.aggregate([{ $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
    Product.countDocuments(),
  ]);

  const orderStatusCount: Record<string, number> = {
    pending: 0,
    confirmed: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };
  let totalOrders = 0;
  for (const { _id, count } of statusAgg) {
    orderStatusCount[_id] = count;
    totalOrders += count;
  }

  return {
    totalOrderAmount: revenueAgg[0]?.totalOrderAmount ?? 0,
    deliveredAmount: revenueAgg[0]?.deliveredAmount ?? 0,
    totalOrders,
    totalProducts,
    orderStatusCount,
  };
};

export const DashboardService = { getOverviewFromDB, getRecentOrdersFromDB, getRecentContactsFromDB };
