"use client";

import { useSearchParams } from "next/navigation";
import { XCircle, ShoppingBag, RefreshCw, ShieldAlert } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";

export default function CancelClient() {
  const searchParams = useSearchParams();
  searchParams.get("order_id");

  return (
    <div className="min-h-[80vh] bg-[#F7F5EC] flex items-center justify-center px-4 py-16">
      <Card radius="xl" padding="lg" className="sm:p-10 max-w-lg w-full text-center shadow-xs">
        <div className="w-16 h-16 bg-amber-50 border border-amber-200 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-5 shadow-2xs">
          <XCircle className="w-9 h-9 stroke-[2.2]" />
        </div>

        <Badge
          variant="subtle"
          size="md"
          className="uppercase tracking-wider text-[#77796D] mb-3"
          icon={<ShieldAlert className="w-3.5 h-3.5 text-amber-600" />}
        >
          Checkout Cancelled
        </Badge>

        <h1 className="text-2xl sm:text-3xl font-heading font-semibold text-[#292D22] mb-3">
          Payment Was Not Completed
        </h1>

        <p className="text-sm text-[#77796D] mb-6 leading-relaxed">
          You cancelled the Stripe checkout process. No payment was captured, and no funds were deducted from your card. Your selected items are still safely saved in your shopping bag.
        </p>

        <Card variant="subtle" padding="sm" className="text-xs text-[#77796D] mb-8 text-left space-y-1.5">
          <p className="font-semibold text-[#292D22]">Need assistance or want to try again?</p>
          <p>
            You can reopen your cart anytime, double-check your shipping details, or select an alternative payment method.
          </p>
        </Card>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Button
            href="/checkout"
            size="lg"
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            className="w-full sm:w-auto"
          >
            Retry Checkout
          </Button>

          <Button
            href="/cart"
            variant="outline"
            size="lg"
            leftIcon={<ShoppingBag className="w-3.5 h-3.5 text-[#606B45]" />}
            className="w-full sm:w-auto"
          >
            Review Bag
          </Button>
        </div>
      </Card>
    </div>
  );
}
