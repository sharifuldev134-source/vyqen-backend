import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { SettingService } from './setting.service';

const upsertPolicy = catchAsync(async (req: Request, res: Response) => {
  const result = await SettingService.upsertPolicyToDB(req.body);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Setting saved successfully',
    data: result,
  });
});

const getAllPolicies = catchAsync(async (req: Request, res: Response) => {
  const result = await SettingService.getAllPoliciesFromDB();

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Settings retrieved successfully',
    data: result,
  });
});

const getPolicyByType = catchAsync(async (req: Request, res: Response) => {
  const result = await SettingService.getPolicyByTypeFromDB(req.params.type);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Setting retrieved successfully',
    data: result,
  });
});

const updatePolicy = catchAsync(async (req: Request, res: Response) => {
  const result = await SettingService.updatePolicyToDB(req.params.id, req.body);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Setting updated successfully',
    data: result,
  });
});

export const SettingController = {
  upsertPolicy,
  getAllPolicies,
  getPolicyByType,
  updatePolicy,
};
