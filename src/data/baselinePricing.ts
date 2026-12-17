export interface BaselineCoursePricing {
  id: string;
  title: string;
  priceInr: number;
}

export interface BaselineCouponDef {
  code: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr: number;
  active: boolean;
  description: string;
}

export const STARTER_COMPLETE_BUNDLE_ID = 'starter-complete-bundle';
export const STARTER_COMPLETE_BUNDLE_PRICE_INR = 699;

export const BASELINE_PRICING: Record<string, BaselineCoursePricing> = {
  starter: {
    id: 'starter',
    title: 'Starter',
    priceInr: 299,
  },
  'complete-course': {
    id: 'complete-course',
    title: 'Complete Course',
    priceInr: 499,
  },
  [STARTER_COMPLETE_BUNDLE_ID]: {
    id: STARTER_COMPLETE_BUNDLE_ID,
    title: 'Starter + Complete Course Combo',
    priceInr: STARTER_COMPLETE_BUNDLE_PRICE_INR,
  },
  mentorship: {
    id: 'mentorship',
    title: 'Mentorship',
    priceInr: 1999,
  },
};

export const BASELINE_COUPONS: Record<string, BaselineCouponDef> = {
  ALPHA15: {
    code: 'ALPHA15',
    discountType: 'percent',
    discountValue: 15,
    minOrderInr: 250,
    maxDiscountInr: 500,
    active: true,
    description: '15% off on all alphorix stages (up to Rs. 500)',
  },
  WELCOME50: {
    code: 'WELCOME50',
    discountType: 'flat',
    discountValue: 50,
    minOrderInr: 250,
    maxDiscountInr: 50,
    active: true,
    description: 'Flat Rs. 50 off for new alphorix students',
  },
  MENTOR20: {
    code: 'MENTOR20',
    discountType: 'percent',
    discountValue: 20,
    minOrderInr: 1500,
    maxDiscountInr: 500,
    active: true,
    description: '20% off on the Mentorship stage (min Rs. 1,500)',
  },
};
