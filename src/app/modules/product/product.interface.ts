import { Model, Types } from 'mongoose';

// Specifications সাব-অবজেক্টের জন্য ইন্টারফেস
export interface IProductSpecifications {
  output: string; // যেমন: "650 lm"
  power: string; // যেমন: "6W Integrated Warm LED"
  craft: string; // যেমন: "Mouth-blown Amber Glass, Aged Brushed Brass"
  warranty?: string; // যেমন: "5y Warranty"
  isInsured?: boolean; // যেমন: true ("Insured")
}

// মূল Product ইন্টারফেস
export interface IProduct {
  title: string; // "Solis Amber Luminaire"
  category: Types.ObjectId; // "TABLE LAMP"
  badge?: string; // "BEST SELLER" (ঐচ্ছিক)

  shortDescription: string; // কার্ডের ছোট বিবরণ
  fullDescription: string; // মডাল/ডিটেইলস পেজের বিস্তারিত বিবরণ

  price: number; // বর্তমান দাম: 340

  stockQuantity: number; // koyta product stock-e ache (order hole kome jay)
  inStock: boolean; // stockQuantity > 0 hole true (auto)
  stockStatusText?: string; // "In Stock (Ready to dispatch)"

  images: string[]; // মেইন ইমেজ ও থাম্বনেইল গ্যালারির URL অ্যারে

  specifications: IProductSpecifications;
}


export type IProductFilters = {
  searchTerm?: string;
  category?: string;
  badge?: string;
  inStock?: boolean | string;
  minPrice?: number | string;
  maxPrice?: number | string;
};


export type ProductModel = Model<IProduct>;

