import { model, Schema } from 'mongoose';
import {
  IProduct,
  IProductSpecifications,
  ProductModel,
} from './product.interface';

const productSpecificationsSchema = new Schema<IProductSpecifications>(
  {
    output: {
      type: String,
      required: [true, 'Output specification is required'],
      trim: true,
    },
    power: {
      type: String,
      required: [true, 'Power specification is required'],
      trim: true,
    },
    craft: {
      type: String,
      required: [true, 'Craft specification is required'],
      trim: true,
    },
    warranty: {
      type: String,
      default: '',
      trim: true,
    },
    isInsured: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false },
);

const productSchema = new Schema<IProduct, ProductModel>(
  {
    title: {
      type: String,
      required: [true, 'Product title is required'],
      trim: true,
    },
    category: {
      type: Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    badge: {
      type: String,
      default: '',
      trim: true,
    },
    shortDescription: {
      type: String,
      required: [true, 'Short description is required'],
      trim: true,
    },
    fullDescription: {
      type: String,
      required: [true, 'Full description is required'],
      trim: true,
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price must be positive'],
    },
    originalPrice: {
      type: Number,
      default: null,
    },
    inStock: {
      type: Boolean,
      default: true,
    },
    stockStatusText: {
      type: String,
      default: 'In Stock (Ready to dispatch)',
      trim: true,
    },
    images: {
      type: [String],
      required: [true, 'At least one product image is required'],
      default: [],
    },
    specifications: {
      type: productSpecificationsSchema,
      required: [true, 'Specifications are required'],
    },
  },
  {
    timestamps: true,
  },
);

export const Product = model<IProduct, ProductModel>('Product', productSchema);
