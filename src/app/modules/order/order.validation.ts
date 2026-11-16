import { z } from 'zod';

const deliveryDestinationSchema = z.object({
  fullName: z
    .string({ required_error: 'Full name is required' })
    .min(1, 'Full name cannot be empty'),
  contactPhone: z
    .string({ required_error: 'Contact phone is required' })
    .min(1, 'Contact phone cannot be empty'),
  email: z.string().email('Invalid email address').optional().or(z.literal('')),
  city: z
    .string({ required_error: 'City is required' })
    .min(1, 'City cannot be empty'),
  streetAddress: z
    .string({ required_error: 'Street address is required' })
    .min(1, 'Street address cannot be empty'),
  orderNotes: z.string().optional(),
});

// Client only sends the delivery area (+ optional promo/discount).
// subtotal, deliveryCharge and totalAmount are calculated on the server.
const pricingSummarySchema = z.object({
  promoCode: z.string().optional(),
  discount: z.number().min(0).optional(),
  deliveryArea: z.enum(['inside_dhaka', 'outside_dhaka'], {
    required_error: 'Delivery area must be inside_dhaka or outside_dhaka',
  }),
});

const orderItemSchema = z.object({
  productId: z.string({ required_error: 'Product ID is required' }),
  quantity: z
    .number({ required_error: 'Quantity is required' })
    .min(1, 'Quantity must be at least 1'),
  price: z.number().min(0).optional(),
});

const createOrderZodSchema = z.object({
  body: z.object({
    items: z
      .array(orderItemSchema, { required_error: 'Items are required' })
      .min(1, 'At least one item is required in the order'),
    deliveryDestination: deliveryDestinationSchema,
    pricing: pricingSummarySchema,
    paymentMethod: z.string().optional(),
  }),
});

const updateOrderZodSchema = z.object({
  body: z.object({
    orderStatus: z
      .enum([
        'pending',
        'confirmed',
        'processing',
        'shipped',
        'delivered',
        'cancelled',
      ])
      .optional(),
    paymentStatus: z.enum(['unpaid', 'paid', 'refunded']).optional(),
    paymentMethod: z.string().optional(),
    deliveryDestination: deliveryDestinationSchema.partial().optional(),
    pricing: pricingSummarySchema.partial().optional(),
  }),
});

const updateOrderStatusZodSchema = z.object({
  body: z
    .object({
      orderStatus: z
        .enum([
          'pending',
          'confirmed',
          'processing',
          'shipped',
          'delivered',
          'cancelled',
        ])
        .optional(),
      paymentStatus: z.enum(['unpaid', 'paid', 'refunded']).optional(),
    })
    .refine(b => b.orderStatus || b.paymentStatus, {
      message: 'Provide orderStatus or paymentStatus',
    }),
});

export const OrderValidation = {
  updateOrderStatusZodSchema,
  createOrderZodSchema,
  updateOrderZodSchema,
};
