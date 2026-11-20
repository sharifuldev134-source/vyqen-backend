import { StatusCodes } from 'http-status-codes';
import ApiError from '../../../errors/ApiError';
import { IPolicy } from './setting.interface';
import { Policy } from './setting.model';

// Same type + title thakle error, noile notun create
const upsertPolicyToDB = async (payload: IPolicy) => {
  const { type, title } = payload;

  const isExist = await Policy.exists({ type, title });
  if (isExist) {
    throw new ApiError(
      StatusCodes.CONFLICT,
      `"${title}" already exists for type "${type}"`,
    );
  }

  return Policy.create(payload);
};

const getAllPoliciesFromDB = async () => Policy.find().sort({ type: 1 });

// ek type-er shob data
const getPolicyByTypeFromDB = async (type: string) =>
  Policy.find({ type }).sort({ createdAt: -1 });

const updatePolicyToDB = async (id: string, payload: Partial<IPolicy>) => {
  const current = await Policy.findById(id);
  if (!current) {
    throw new ApiError(StatusCodes.NOT_FOUND, 'Policy not found');
  }

  // type/title change hole onno kono data-r sathe duplicate hocche kina check
  const type = payload.type ?? current.type;
  const title = payload.title ?? current.title;
  const duplicate = await Policy.exists({ type, title, _id: { $ne: id } });
  if (duplicate) {
    throw new ApiError(
      StatusCodes.CONFLICT,
      `"${title}" already exists for type "${type}"`,
    );
  }

  return Policy.findByIdAndUpdate(id, payload, {
    new: true,
    runValidators: true,
  });
};

export const SettingService = {
  upsertPolicyToDB,
  getAllPoliciesFromDB,
  getPolicyByTypeFromDB,
  updatePolicyToDB,
};
