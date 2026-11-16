import { model, Schema } from 'mongoose';
import {
  IDeliveryDestination,
  IOrder,
  IOrderItem,
  IPricingSummary,
  OrderModel,
} from './order.interface';

const deliveryDestinationSchema = new Schema<IDeliveryDestination>(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    contactPhone: {
      type: String,
      required: [true, 'Contact phone is required'],
      trim: true,
    },
    email: {
      type: String,
      trim: true,
      default: '',
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
    },
    streetAddress: {
      type: String,
      required: [true, 'Street address is required'],
      trim: true,
    },
    orderNotes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { _id: false },
);

const pricingSummarySchema = new Schema<IPricingSummary>(
  {
    subtotal: {
      type: Number,
      required: [true, 'Subtotal is required'],
      min: [0, 'Subtotal must be positive'],
    },
    promoCode: {
      type: String,
      default: '',
      trim: true,
    },
    discount: {
      type: Number,
      default: 0,
      min: [0, 'Discount must be positive'],
    },
    deliveryArea: {
      type: String,
      enum: ['inside_dhaka', 'outside_dhaka'],
      required: [true, 'Delivery area is required'],
    },
    deliveryCharge: {
      type: Number,
      required: [true, 'Delivery charge is required'],
      min: [0, 'Delivery charge must be positive'],
    },
    totalAmount: {
      type: Number,
      required: [true, 'Total amount is required'],
      min: [0, 'Total amount must be positive'],
    },
  },
  { _id: false },
);

const orderItemSchema = new Schema<IOrderItem>(
  {
    productId: {
      type: Schema.Types.ObjectId,
      ref: 'Product',
      required: [true, 'Product ID is required'],
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1'],
    },
    price: {
      type: Number,
      default: 0,
      min: [0, 'Price must be positive'],
    },
  },
  { _id: false },
);

const orderSchema = new Schema<IOrder, OrderModel>(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    items: {
      type: [orderItemSchema],
      required: [true, 'Order items are required'],
      validate: {
        validator: (items: IOrderItem[]) => items && items.length > 0,
        message: 'Order must contain at least one item',
      },
    },
    deliveryDestination: {
      type: deliveryDestinationSchema,
      required: [true, 'Delivery destination is required'],
    },
    pricing: {
      type: pricingSummarySchema,
      required: [true, 'Pricing summary is required'],
    },
    orderStatus: {
      type: String,
      enum: [
        'pending',
        'confirmed',
        'processing',
        'shipped',
        'delivered',
        'cancelled',
      ],
      default: 'pending',
    },
    paymentStatus: {
      type: String,
      enum: ['unpaid', 'paid', 'refunded'],
      default: 'unpaid',
    },
    paymentMethod: {
      type: String,
      default: 'cod',
      trim: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
    },
  },
);

(orderSchema as any).set('strictPopulate', false);

// High-performance indexes
orderSchema.index({ orderStatus: 1, createdAt: -1 });
orderSchema.index({ paymentStatus: 1, createdAt: -1 });
orderSchema.index({ 'pricing.deliveryArea': 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ 'deliveryDestination.contactPhone': 1 });

export const Order = model<IOrder, OrderModel>('Order', orderSchema);
