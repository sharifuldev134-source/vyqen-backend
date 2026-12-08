import { z } from 'zod';

const specificationsSchema = z.object({
  output: z.string({ required_error: 'Output specification is required' }),
  power: z.string({ required_error: 'Power specification is required' }),
  craft: z.string({ required_error: 'Craft specification is required' }),
  warranty: z.string().optional(),
  isInsured: z.boolean().optional(),
});

const updateSpecificationsSchema = z.object({
  output: z.string().optional(),
  power: z.string().optional(),
  craft: z.string().optional(),
  warranty: z.string().optional(),
  isInsured: z.boolean().optional(),
});

const createProductZodSchema = z.object({
  body: z.object({
    title: z
      .string({ required_error: 'Product title is required' })
      .min(1, 'Product title cannot be empty'),
    category: z.string({ required_error: 'Category ID is required' }),
    badge: z.string().optional(),
    shortDescription: z
      .string({ required_error: 'Short description is required' })
      .min(1, 'Short description cannot be empty'),
    fullDescription: z
      .string({ required_error: 'Full description is required' })
      .min(1, 'Full description cannot be empty'),
    price: z
      .number({ required_error: 'Price is required' })
      .min(0, 'Price must be positive'),
    stockQuantity: z.coerce
      .number()
      .int('Stock quantity must be an integer')
      .min(0, 'Stock quantity cannot be negative')
      .optional(),
    inStock: z.boolean().optional(),
    stockStatusText: z.string().optional(),
    images: z.array(z.string()).optional(),
    specifications: specificationsSchema,
  }),
});

const updateProductZodSchema = z.object({
  body: z.object({
    title: z.string().min(1).optional(),
    category: z.string().optional(),
    badge: z.string().optional(),
    shortDescription: z.string().min(1).optional(),
    fullDescription: z.string().min(1).optional(),
    price: z.number().min(0).optional(),
    stockQuantity: z.coerce
      .number()
      .int('Stock quantity must be an integer')
      .min(0, 'Stock quantity cannot be negative')
      .optional(),
    inStock: z.boolean().optional(),
    stockStatusText: z.string().optional(),
    images: z.array(z.string()).optional(),
    deleteImages: z.array(z.string()).optional(),
    specifications: updateSpecificationsSchema.optional(),
  }),
});

const updateProductStatusZodSchema = z.object({
  body: z
    .object({
      badge: z.string().trim().optional(), // "" clears the badge
      inStock: z.boolean().optional(),
    })
    .refine(b => b.badge !== undefined || b.inStock !== undefined, {
      message: 'Provide badge or inStock',
    }),
});

export const ProductValidation = {
  updateProductStatusZodSchema,
  createProductZodSchema,
  updateProductZodSchema,
};
