import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { ContactusService } from './contactus.service';

const createInquiry = catchAsync(async (req: Request, res: Response) => {
  const result = await ContactusService.createInquery(req.body);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.CREATED,
    message: 'Inquiry submitted successfully',
    data: result,
  });
});

const getAllInquiries = catchAsync(async (req: Request, res: Response) => {
  const result = await ContactusService.getAllInquiriesFromDB(req.query);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Inquiries retrieved successfully',
    data: result,
  });
});

const getSingleInquiry = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await ContactusService.getSingleInquiryFromDB(id);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Inquiry retrieved successfully',
    data: result,
  });
});

const updateInquiry = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await ContactusService.updateInquiryStatusToDB(id, req.body);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Inquiry updated successfully',
    data: result,
  });
});

const deleteInquiry = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await ContactusService.deleteInquiryFromDB(id);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Inquiry deleted successfully',
    data: result,
  });
});

export const ContactusController = {
  createInquiry,
  getAllInquiries,
  getSingleInquiry,
  updateInquiry,
  deleteInquiry,
};
