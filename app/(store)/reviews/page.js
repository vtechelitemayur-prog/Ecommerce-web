import { Suspense } from "react";
import MyReviewsClient from "./MyReviewsClient";
import { LoadingState } from "@/components/feedback";

export const metadata = {
  title: "My Reviews | Mayur Poshak",
  description: "View, edit, and manage the product reviews you have submitted.",
};

export default function MyReviewsPage() {
  return (
    <Suspense fallback={<LoadingState fullScreen message="Loading your reviews..." />}>
      <MyReviewsClient />
    </Suspense>
  );
}
