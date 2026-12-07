import {
  deleteReviewController,
  updateReviewController,
} from "@/controllers/reviews/reviews.controller";

export function PUT(request, context) {
  return updateReviewController(request, context);
}

export function DELETE(request, context) {
  return deleteReviewController(request, context);
}
