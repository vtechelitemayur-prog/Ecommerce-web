import { Suspense } from "react";
import SuccessClient from "./SuccessClient";
import { LoadingState } from "@/components/feedback";

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <SuccessClient />
    </Suspense>
  );
}
