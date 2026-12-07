import { listCoupons, createCouponHandler } from "@/controllers/coupons/coupon.controller";

export const GET = listCoupons;
export const POST = createCouponHandler;
