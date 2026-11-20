import { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import catchAsync from '../../../shared/catchAsync';
import sendResponse from '../../../shared/sendResponse';
import { ProductService } from './product.service';

const extractFiles = (req: Request): Express.Multer.File[] => {
  if (Array.isArray(req.files)) return req.files;
  if (req.files) return Object.values(req.files).flat();
  return req.file ? [req.file] : [];
};

const createProduct = catchAsync(async (req: Request, res: Response) => {
  const files = extractFiles(req);
  const result = await ProductService.createProductToDB(req.body, files);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.CREATED,
    message: 'Product created successfully',
    data: result,
  });
});

const getAllProducts = catchAsync(async (req: Request, res: Response) => {
  const result = await ProductService.getAllProductsFromDB(req.query);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Products retrieved successfully',
    pagination: result.meta,
    data: result.data,
  });
});

const getProductsByCategory = catchAsync(
  async (req: Request, res: Response) => {
    const { categoryId } = req.params;
    const result = await ProductService.getProductsByCategoryFromDB(
      categoryId,
      req.query,
    );

    sendResponse(res, {
      success: true,
      statusCode: StatusCodes.OK,
      message: `Products of "${result.category.name}" retrieved successfully`,
      pagination: result.meta,
      data: result.data,
    });
  },
);

const getSingleProduct = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await ProductService.getSingleProductFromDB(id);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Product retrieved successfully',
    data: result,
  });
});

const updateProduct = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const files = extractFiles(req);
  const result = await ProductService.updateProductToDB(id, req.body, files);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Product updated successfully',
    data: result,
  });
});

const updateProductStatus = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const { badge, inStock } = req.body;
  const result = await ProductService.updateProductStatusToDB(id, {
    badge,
    inStock,
  });

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Product status updated successfully',
    data: result,
  });
});

const deleteProduct = catchAsync(async (req: Request, res: Response) => {
  const { id } = req.params;
  const result = await ProductService.deleteProductFromDB(id);

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Product deleted successfully',
    data: result,
  });
});

const getProductStats = catchAsync(async (req: Request, res: Response) => {
  const result = await ProductService.getProductStatsFromDB();

  sendResponse(res, {
    success: true,
    statusCode: StatusCodes.OK,
    message: 'Product stats retrieved successfully',
    data: result,
  });
});

export const ProductController = {
  getProductStats,
  createProduct,
  getAllProducts,
  getProductsByCategory,
  getSingleProduct,
  updateProduct,
  updateProductStatus,
  deleteProduct,
};
