import { z } from 'zod';

const createCategoryZodSchema = z.object({
  body: z.object({
    name: z
      .string({ required_error: 'Category name is required' })
      .min(1, 'Category name cannot be empty'),
    designCount: z.number().optional(),
    displayOrder: z.number().optional(),
    isActive: z.boolean().optional(),
  }),
});

const updateCategoryZodSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Category name cannot be empty').optional(),
    designCount: z.number().optional(),
    displayOrder: z.number().optional(),
    isActive: z.boolean().optional(),
  }),
});

export const CategoryValidation = {
  createCategoryZodSchema,
  updateCategoryZodSchema,
};
