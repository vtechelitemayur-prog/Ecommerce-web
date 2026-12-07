import {
  getCouponHandler,
  updateCouponHandler,
  deleteCouponHandler,
} from "@/controllers/coupons/coupon.controller";

export const GET = getCouponHandler;
export const PUT = updateCouponHandler;
export const DELETE = deleteCouponHandler;
