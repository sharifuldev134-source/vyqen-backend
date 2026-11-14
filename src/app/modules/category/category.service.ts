import { StatusCodes } from 'http-status-codes';
import ApiError from '../../../errors/ApiError';
import { ICategory } from './category.interface';
import { Category } from './category.model';

const createCategoryToDB = async (payload: ICategory): Promise<ICategory> => {
    const isExist = await Category.findOne({
        name: { $regex: new RegExp(`^${payload.name.trim()}$`, 'i') },
    });

    if (isExist) {
        throw new ApiError(StatusCodes.BAD_REQUEST, 'Category already exists');
    }

    const result = await Category.create(payload);
    return result;
};

const getAllCategoriesFromDB = async (query?: Record<string, unknown> | string) => {
    const filter: Record<string, unknown> = {};

    let search: string | undefined;
    if (typeof query === 'string') {
        search = query.trim();
    } else if (query) {
        const term = (query.searchTerm as string) || (query.name as string);
        if (term) {
            search = term.trim();
        }
    }

    if (search) {
        filter.name = { $regex: search, $options: 'i' };
    }

    const result = await Category.find(filter).sort({ createdAt: -1 });
    return result;
};

const getSingleCategoryFromDB = async (
    id: string,
): Promise<ICategory | null> => {
    const result = await Category.findById(id);
    if (!result) {
        throw new ApiError(StatusCodes.NOT_FOUND, 'Category not found');
    }
    return result;
};

const updateCategoryToDB = async (
    id: string,
    payload: Partial<ICategory>,
): Promise<ICategory | null> => {
    const isExist = await Category.findById(id);
    if (!isExist) {
        throw new ApiError(StatusCodes.NOT_FOUND, 'Category not found');
    }

    if (payload.name) {
        const isDuplicate = await Category.findOne({
            name: { $regex: new RegExp(`^${payload.name.trim()}$`, 'i') },
            _id: { $ne: id },
        });
        if (isDuplicate) {
            throw new ApiError(
                StatusCodes.BAD_REQUEST,
                'Category name already exists',
            );
        }
    }

    const result = await Category.findByIdAndUpdate(id, payload, {
        new: true,
        runValidators: true,
    });

    return result;
};

const deleteCategoryFromDB = async (id: string): Promise<ICategory | null> => {
    const isExist = await Category.findById(id);
    if (!isExist) {
        throw new ApiError(StatusCodes.NOT_FOUND, 'Category not found');
    }

    const result = await Category.findByIdAndDelete(id);
    return result;
};

export const CategoryService = {
    createCategoryToDB,
    getAllCategoriesFromDB,
    getSingleCategoryFromDB,
    updateCategoryToDB,
    deleteCategoryFromDB,
};
