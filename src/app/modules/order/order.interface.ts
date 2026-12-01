import { Model, Types } from 'mongoose';

export interface IDeliveryDestination {
  fullName: string; // e.g., "Rifat Miah"
  contactPhone: string; // e.g., "+880 1700-000000"
  email?: string; // e.g., "rifat@example.com"
  city: string; // e.g., "Dhaka"
  streetAddress: string; // e.g., "Gulshan Avenue, Road 45"
  orderNotes?: string; // Description / Order Notes
}

export interface IPricingSummary {
  subtotal: number; // e.g., 340
  promoCode?: string; // e.g., "ORANGE15"
  discount?: number; // e.g., 50
  deliveryArea: 'inside_dhaka' | 'outside_dhaka';
  deliveryCharge: number; // 60 (Inside Dhaka) or 120 (Outside Dhaka)
  totalAmount: number; // subtotal - discount (delivery charge NOT included)
}

export interface IOrderItem {
  productId: Types.ObjectId;
  quantity: number;
  price?: number; // Unit price at the time of purchase
}

export interface IOrder {
  orderNumber?: string; // Auto-generated unique ID (e.g., "ORD-20261114-001")
  items: IOrderItem[];
  deliveryDestination: IDeliveryDestination;
  pricing: IPricingSummary;
  orderStatus:
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';
  paymentStatus: 'unpaid' | 'paid' | 'refunded';
  paymentMethod?: string; // e.g., 'cod' | 'online'
}

export type OrderModel = Model<IOrder>;

export type IOrderFilters = {
  searchTerm?: string;
  orderStatus?: string;
  paymentStatus?: string;
  deliveryArea?: string;
};
