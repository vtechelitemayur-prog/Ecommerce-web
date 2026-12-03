import { Suspense } from "react";
import OrdersClient from "./OrdersClient";
import { LoadingState } from "@/components/feedback";

export default function OrdersPage() {
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <OrdersClient />
    </Suspense>
  );
}
