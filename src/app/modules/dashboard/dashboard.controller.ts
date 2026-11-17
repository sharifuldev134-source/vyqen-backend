import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { DashboardService } from './dashboard.service';

const getOverview = catchAsync(async (req: Request, res: Response) => {
  const result = await DashboardService.getOverviewFromDB();

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Dashboard overview retrieved successfully',
    data: result,
  });
});

const getRecentOrders = catchAsync(async (req: Request, res: Response) => {
  const result = await DashboardService.getRecentOrdersFromDB(req.query.limit);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Recent orders retrieved successfully',
    data: result,
  });
});

const getRecentContacts = catchAsync(async (req: Request, res: Response) => {
  const result = await DashboardService.getRecentContactsFromDB(req.query.limit);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Recent contact messages retrieved successfully',
    data: result,
  });
});

export const DashboardController = {
  getOverview,
  getRecentOrders,
  getRecentContacts,
};
