import {
  createProductReviewController,
  getProductReviewsController,
} from "@/controllers/reviews/reviews.controller";

export function GET(request, context) {
  return getProductReviewsController(request, context);
}

export function POST(request, context) {
  return createProductReviewController(request, context);
}
