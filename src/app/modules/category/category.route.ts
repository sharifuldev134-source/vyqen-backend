import express from 'express';
import { USER_ROLES } from '../../../enums/user';
import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { CategoryController } from './category.controller';
import { CategoryValidation } from './category.validation';

const router = express.Router();

// Create category
router.post(
    '/create',
    auth(USER_ROLES.ADMIN),
    validateRequest(CategoryValidation.createCategoryZodSchema),
    CategoryController.createCategory,
);

// Get all categories with filter
router.get('/get-all', CategoryController.getAllCategories);

// Get single category
router.get('/get-single/:id', CategoryController.getSingleCategory);

// Edit / Update category
router.patch(
    '/update/:id',
    auth(USER_ROLES.ADMIN),
    validateRequest(CategoryValidation.updateCategoryZodSchema),
    CategoryController.updateCategory,
);

// Delete category
router.delete(
    '/delete/:id',
    auth(USER_ROLES.ADMIN),
    CategoryController.deleteCategory,
);

export const CategoryRoutes = router;
