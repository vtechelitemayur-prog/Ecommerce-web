import { Suspense } from "react";
import CheckoutClient from "./CheckoutClient";
import { LoadingState } from "@/components/feedback";

export default function CheckoutPage() {
  return (
    <Suspense fallback={<LoadingState fullScreen message="" />}>
      <CheckoutClient />
    </Suspense>
  );
}
