import { StatusCodes } from 'http-status-codes';
import ApiError from '../../../errors/ApiError';
import { NotificationService } from '../notification/notification.service';
import { IInquiry } from './contactus.interface';
import { inquiry } from './contactus.model';

const createInquery = async (payload: IInquiry) => {
  const result = await inquiry.create(payload);

  // Admin-ke real-time notification
  void NotificationService.sendNotification({
    type: 'contact',
    title: 'New contact message',
    message: `${result.name} (${result.phone}) sent a message`,
    refId: result._id,
  });

  return result;
};

const getAllInquiriesFromDB = async (query?: Record<string, unknown>) => {
  const filter: Record<string, unknown> = {};

  if (query?.searchTerm) {
    const search = (query.searchTerm as string).trim();
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { phone: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
    ];
  }

  if (query?.status) {
    filter.status = query.status;
  }

  const result = await inquiry.find(filter).sort({ createdAt: -1 });
  return result;
};

const getSingleInquiryFromDB = async (id: string) => {
  const result = await inquiry.findById(id);
  if (!result) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Inquiry not found');
  }
  return result;
};

const updateInquiryStatusToDB = async (
  id: string,
  payload: Partial<IInquiry>,
) => {
  const isExist = await inquiry.findById(id);
  if (!isExist) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Inquiry not found');
  }

  const result = await inquiry.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  });

  return result;
};

const deleteInquiryFromDB = async (id: string) => {
  const isExist = await inquiry.findById(id);
  if (!isExist) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Inquiry not found');
  }

  const result = await inquiry.findByIdAndDelete(id);
  return result;
};

export const ContactusService = {
  createInquery,
  getAllInquiriesFromDB,
  getSingleInquiryFromDB,
  updateInquiryStatusToDB,
  deleteInquiryFromDB,
};
