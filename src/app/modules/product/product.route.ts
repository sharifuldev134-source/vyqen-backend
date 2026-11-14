import express, { NextFunction, Request, Response } from 'express';
import { USER_ROLES } from '../../../enums/user';
import { upload } from '../../../helpers/imageUploadHelper';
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
  upload.fields([
    { name: 'images', maxCount: 3 },
    { name: 'image', maxCount: 3 },
  ]),
  parseProductFormData,
  validateRequest(ProductValidation.createProductZodSchema),
  ProductController.createProduct,
);

// Get all products (with search, category, inStock, badge, price filters & pagination)
router.get('/get-all', ProductController.getAllProducts);

// Get single product
router.get('/get-single/:id', ProductController.getSingleProduct);

// Edit / Update product
router.patch(
  '/update/:id',
  auth(USER_ROLES.ADMIN),
  upload.fields([
    { name: 'images', maxCount: 3 },
    { name: 'image', maxCount: 3 },
  ]),
  parseProductFormData,
  validateRequest(ProductValidation.updateProductZodSchema),
  ProductController.updateProduct,
);

// Delete product
router.delete(
  '/delete/:id',
  auth(USER_ROLES.ADMIN),
  ProductController.deleteProduct,
);

export const ProductRoutes = router;
