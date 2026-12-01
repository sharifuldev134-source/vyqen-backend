import { StatusCodes } from 'http-status-codes';
import ApiError from '../../../errors/ApiError';
import { socketHelper } from '../../../helpers/socketHelper';
import { errorLogger } from '../../../shared/logger';
import { INotification } from './notification.interface';
import { Notification } from './notification.model';

export const NOTIFICATION_EVENT = 'notification';

const MAX_PAGE_SIZE = 100;

// DB-te save kore, tarpor admin-der kache real-time pathay.
// Kono error hole shudhu log kore — order / contact create fail korbe na.
const sendNotification = async (
  payload: Pick<INotification, 'type' | 'title' | 'message' | 'refId'>,
) => {
  try {
    const notification = await Notification.create(payload);
    socketHelper.emitToAdmins(NOTIFICATION_EVENT, notification);
  } catch (error) {
    errorLogger.error('Failed to send notification', error);
  }
};

const getAllNotificationsFromDB = async (query: Record<string, unknown>) => {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 10, 1), MAX_PAGE_SIZE);

  const filter: Record<string, unknown> = {};
  if (query.type) filter.type = query.type;
  if (query.isRead !== undefined) filter.isRead = query.isRead === 'true';

  const [data, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ isRead: false }),
  ]);

  return {
    meta: { page, limit, total, totalPage: Math.ceil(total / limit) },
    unreadCount,
    data,
  };
};

const markAsReadToDB = async (id: string) => {
  const result = await Notification.findByIdAndUpdate(
    id,
    { isRead: true },
    { new: true },
  );
  if (!result) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Notification not found');
  }
  return result;
};

const markAllAsReadToDB = async () => {
  const result = await Notification.updateMany(
    { isRead: false },
    { isRead: true },
  );
  return { modifiedCount: result.modifiedCount };
};

const deleteNotificationFromDB = async (id: string) => {
  const result = await Notification.findByIdAndDelete(id);
  if (!result) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Notification not found');
  }
  return result;
};

export const NotificationService = {
  sendNotification,
  getAllNotificationsFromDB,
  markAsReadToDB,
  markAllAsReadToDB,
  deleteNotificationFromDB,
};
