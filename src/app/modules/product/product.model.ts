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
      index: true,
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
      index: true,
    },
    stockQuantity: {
      type: Number,
      default: 0,
      min: [0, 'Stock quantity cannot be negative'],
      validate: {
        validator: Number.isInteger,
        message: 'Stock quantity must be an integer',
      },
    },
    inStock: {
      type: Boolean,
      default: true,
      index: true,
    },
    stockStatusText: {
      type: String,
      default: 'In Stock',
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
    toJSON: {
      virtuals: true,
    },
  },
);

// inStock always follows stockQuantity on create / save
productSchema.pre('save', function (next) {
  if (this.isModified('stockQuantity') || this.isNew) {
    this.inStock = this.stockQuantity > 0;
  }
  next();
});

// Indexes for high performance querying and sorting
productSchema.index({ category: 1, createdAt: -1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ price: 1, inStock: 1 });
productSchema.index({
  title: 'text',
  shortDescription: 'text',
  fullDescription: 'text',
  badge: 'text',
});

export const Product = model<IProduct, ProductModel>('Product', productSchema);
