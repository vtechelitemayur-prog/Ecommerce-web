import {
  deleteAdminReviewController,
  getAdminReviewByIdController,
  moderateAdminReviewController,
} from "@/controllers/reviews/admin-reviews.controller";

export function GET(request, context) {
  return getAdminReviewByIdController(request, context);
}

export function PATCH(request, context) {
  return moderateAdminReviewController(request, context);
}

export function DELETE(request, context) {
  return deleteAdminReviewController(request, context);
}
