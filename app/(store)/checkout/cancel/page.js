import { Suspense } from "react";
import CancelClient from "./CancelClient";
import { LoadingState } from "@/components/feedback";

export default function CheckoutCancelPage() {
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <CancelClient />
    </Suspense>
  );
}
