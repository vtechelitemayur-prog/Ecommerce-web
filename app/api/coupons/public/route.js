import connectDB from "@/lib/db";
import Coupon from "@/models/Coupon";
import { jsonSuccess, jsonError } from "@/lib/api-response";
import { NextResponse } from "next/server";

const SAFE_FIELDS =
  "code description discountType discountValue minOrderAmount maxDiscount " +
  "startDate expiryDate applicableProducts applicableCategories";

export async function GET() {
  try {
    await connectDB();
    const now = new Date();

    const coupons = await Coupon.find({
      isActive: true,
      isPublic: true,
      $or: [{ startDate: null }, { startDate: { $lte: now } }],
      $and: [{ $or: [{ expiryDate: null }, { expiryDate: { $gte: now } }] }],
    })
      .select(SAFE_FIELDS)
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    const safe = coupons.map((c) => ({
      id: c._id.toString(),
      code: c.code,
      description: c.description,
      discountType: c.discountType,
      discountValue: c.discountValue,
      minOrderAmount: c.minOrderAmount,
      maxDiscount: c.maxDiscount,
      startDate: c.startDate,
      expiryDate: c.expiryDate,
      applicableProducts: c.applicableProducts?.map(String) ?? [],
      applicableCategories: c.applicableCategories ?? [],
    }));

    return NextResponse.json(
      { success: true, coupons: safe },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=60",
        },
      }
    );
  } catch (err) {
    console.error("[Public Coupons Error]:", err);
    return jsonError("Failed to load promotions", 500);
  }
}
