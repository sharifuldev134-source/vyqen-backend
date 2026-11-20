import express, { NextFunction, Request, Response } from 'express';
import { USER_ROLES } from '../../../enums/user';
import { uploadImages } from '../../../helpers/imageUploadHelper';
import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { ProductController } from './product.controller';
import { ProductValidation } from './product.validation';
import { parseProductFormData } from '../../../helpers/imageFun';

const router = express.Router();


// Create product
router.post(
  '/create',
  auth(USER_ROLES.ADMIN),
  uploadImages,
  parseProductFormData,
  validateRequest(ProductValidation.createProductZodSchema),
  ProductController.createProduct,
);

// Product stats (total, in stock, out of stock, average price)
router.get(
  '/stats',
  auth(USER_ROLES.ADMIN),
  ProductController.getProductStats,
);

// Get all products (with search, category, inStock, badge, price filters & pagination)
router.get('/get-all', ProductController.getAllProducts);

// Get products of a category (search, price, badge, inStock filters & pagination)
router.get('/by-category/:categoryId', ProductController.getProductsByCategory);

// Get single product
router.get('/get-single/:id', ProductController.getSingleProduct);

// Edit / Update product
router.patch(
  '/update/:id',
  auth(USER_ROLES.ADMIN),
  uploadImages,
  parseProductFormData,
  validateRequest(ProductValidation.updateProductZodSchema),
  ProductController.updateProduct,
);

// Update only badge and/or inStock (Admin only, JSON body)
router.patch(
  '/update-status/:id',
  auth(USER_ROLES.ADMIN),
  validateRequest(ProductValidation.updateProductStatusZodSchema),
  ProductController.updateProductStatus,
);

// Delete product
router.delete(
  '/delete/:id',
  auth(USER_ROLES.ADMIN),
  ProductController.deleteProduct,
);

export const ProductRoutes = router;
