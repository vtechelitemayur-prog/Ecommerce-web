export const instant = false;

import { Suspense } from "react";
import OrderDetailClient from "./OrderDetailClient";
import { LoadingState } from "@/components/feedback";

export default function OrderDetailsPage({ params }) {
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <OrderDetailClient params={params} />
    </Suspense>
  );
}
