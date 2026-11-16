import { IPricingSummary } from './order.interface';

// Delivery charge (BDT) per delivery area. Single source of truth.
export const DELIVERY_CHARGES: Record<
  IPricingSummary['deliveryArea'],
  number
> = {
  inside_dhaka: 60,
  outside_dhaka: 120,
};

export const calculatePricing = (
  subtotal: number,
  deliveryArea: IPricingSummary['deliveryArea'],
  discount = 0,
  promoCode = '',
): IPricingSummary => {
  const safeDiscount = Math.min(Math.max(Number(discount) || 0, 0), subtotal);
  const deliveryCharge = DELIVERY_CHARGES[deliveryArea];
  return {
    subtotal, // products bill only (no delivery charge)
    promoCode,
    discount: safeDiscount,
    deliveryArea,
    deliveryCharge, // delivery charge, kept as a separate field
    totalAmount: subtotal - safeDiscount + deliveryCharge,
  };
};
