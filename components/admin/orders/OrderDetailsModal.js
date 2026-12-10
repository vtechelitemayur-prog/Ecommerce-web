"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  Mail,
  MapPin,
  Package,
  Phone,
  ReceiptText,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  formatOrderCurrency,
  formatOrderDate,
  getRemainingRefundableAmount,
  getOrderStatusMeta,
  getPaymentStatusMeta,
} from "@/lib/order-status";
import { Badge, Button, Modal } from "@/components/ui";

function DetailSection({ icon: Icon, title, children, className = "" }) {
  return (
    <section
      className={`rounded-2xl border border-[#EAE6D8] bg-white p-4 sm:p-5 ${className}`}
    >
      <div className="mb-4 flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F7F5EC] text-[#606B45]">
          <Icon aria-hidden="true" className="h-4 w-4" />
        </span>
        <h3 className="text-sm font-semibold text-[#292D22]">{title}</h3>
      </div>
      {children}
    </section>
  );
}

function DetailLine({ label, value, valueClassName = "" }) {
  return (
    <div className="flex items-start justify-between gap-4 text-xs">
      <span className="text-[#77796D]">{label}</span>
      <span className={`text-right font-medium text-[#292D22] ${valueClassName}`}>
        {value}
      </span>
    </div>
  );
}

function AddressDetails({ address, includeRecipient = false }) {
  if (!address) {
    return <p className="text-xs text-[#929487]">No address provided.</p>;
  }

  const cityLine = [address.city, address.state, address.postalCode]
    .filter(Boolean)
    .join(", ");
  const lines = [address.streetAddress, cityLine, address.country].filter(Boolean);

  return (
    <div className="space-y-1 text-xs leading-relaxed text-[#55584D]">
      {includeRecipient && address.fullName && (
        <p className="font-semibold text-[#292D22]">{address.fullName}</p>
      )}
      {includeRecipient && address.email && <p>{address.email}</p>}
      {includeRecipient && address.phone && <p>{address.phone}</p>}
      {lines.length > 0 ? (
        lines.map((line, index) => <p key={`${index}-${line}`}>{line}</p>)
      ) : (
        <p>No address provided.</p>
      )}
    </div>
  );
}

function OrderDetailsContent({ order }) {
  const statusMeta = getOrderStatusMeta(order.orderStatus);
  const paymentMeta = getPaymentStatusMeta(order.paymentStatus);
  const shipping = order.shippingAddress || {};
  const account =
    order.user && typeof order.user === "object" ? order.user : null;
  const customerName =
    shipping.fullName || account?.name || "Guest Customer";
  const customerEmail =
    shipping.email || account?.email || "Not provided";
  const customerPhone = shipping.phone || "Not provided";
  const hasDistinctAccountDetails =
    account &&
    ((account.name && account.name !== shipping.fullName) ||
      (account.email && account.email !== shipping.email));
  const itemCount = (order.items || []).reduce(
    (count, item) => count + (Number(item.quantity) || 0),
    0,
  );
  const history = [...(order.statusHistory || [])].sort(
    (first, second) =>
      new Date(second.timestamp || 0).getTime() -
      new Date(first.timestamp || 0).getTime(),
  );
  const remainingRefundable = getRemainingRefundableAmount(order);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col gap-3 rounded-2xl border border-[#EAE6D8] bg-[#F7F5EC]/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#77796D]">
            <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" />
            Placed {formatOrderDate(order.createdAt)}
          </p>
          <h3 className="mt-1 truncate font-mono text-lg font-bold text-[#292D22]">
            {order.orderNumber}
          </h3>
          <p className="mt-0.5 text-xs text-[#77796D]">
            {customerName} · {itemCount} {itemCount === 1 ? "item" : "items"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge
            variant={statusMeta.variant}
            size="sm"
            dot
            dotClassName={statusMeta.dotClass}
          >
            {statusMeta.label}
          </Badge>
          <Badge variant={paymentMeta.variant} size="sm">
            Payment: {paymentMeta.label}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <DetailSection icon={UserRound} title="Customer & shipping">
          <div className="space-y-3">
            <p className="text-sm font-semibold text-[#292D22]">{customerName}</p>
            <div className="flex items-center gap-2 text-xs text-[#55584D]">
              <Mail aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#858E69]" />
              <span className="break-all">{customerEmail}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#55584D]">
              <Phone aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#858E69]" />
              <span>{customerPhone}</span>
            </div>
            {hasDistinctAccountDetails && (
              <div className="rounded-xl bg-[#F7F5EC]/70 px-3 py-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#929487]">
                  Customer account
                </p>
                {account.name && account.name !== shipping.fullName && (
                  <p className="mt-1 text-xs font-medium text-[#414B30]">
                    {account.name}
                  </p>
                )}
                {account.email && account.email !== shipping.email && (
                  <p className="mt-0.5 break-all text-[11px] text-[#77796D]">
                    {account.email}
                  </p>
                )}
              </div>
            )}
            <div className="flex items-start gap-2 border-t border-[#F0EDE3] pt-3">
              <MapPin aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#858E69]" />
              <AddressDetails address={shipping} />
            </div>
            {order.billingAddress && (
              <div className="border-t border-[#F0EDE3] pt-3">
                <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-[#929487]">
                  Billing address
                </p>
                <AddressDetails
                  address={order.billingAddress}
                  includeRecipient
                />
              </div>
            )}
          </div>
        </DetailSection>

        <DetailSection icon={CreditCard} title="Payment & inventory">
          <div className="space-y-3">
            <DetailLine
              label="Method"
              value={
                order.paymentMethod === "stripe"
                  ? "Stripe Checkout"
                  : order.paymentMethod === "cod"
                    ? "Cash on Delivery"
                    : order.paymentMethod || "Not provided"
              }
            />
            <DetailLine
              label="Stock"
              value={order.inventoryDeducted ? "Stock deducted" : "Not deducted"}
            />
            {order.paymentStatus === "failed" && (
              <p className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs text-amber-800">
                Payment failed. Do not fulfill until payment succeeds or the
                order is cancelled.
              </p>
            )}
          </div>
        </DetailSection>
      </div>

      <DetailSection
        icon={Package}
        title={`Products (${order.items?.length || 0}) · ${itemCount} ${
          itemCount === 1 ? "unit" : "units"
        }`}
        className="overflow-hidden"
      >
        {(order.items || []).length === 0 ? (
          <p className="text-xs text-[#929487]">No line items recorded.</p>
        ) : (
          <div className="divide-y divide-[#F0EDE3]">
            {(order.items || []).map((item, index) => {
              const quantity = Number(item.quantity) || 1;
              const lineTotal =
                item.subtotal ?? Number(item.price || 0) * quantity;

              return (
                <div
                  key={item._id || item.id || `${item.name}-${index}`}
                  className="flex items-center gap-3 py-3 first:pt-0 last:pb-0 sm:gap-4"
                >
                  <div className="relative flex w-12 aspect-[4/5] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#EAE6D8] bg-[#F7F5EC] text-[#606B45]">
                    {item.image ? (
                      <Image
                        src={item.image}
                        alt={item.name || "Ordered product"}
                        fill
                        sizes="48px"
                        className="h-full w-full object-cover"
                        unoptimized
                      />
                    ) : (
                      <Package aria-hidden="true" className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold text-[#292D22]">
                      {item.name || "Product"}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      <Badge variant="subtle" size="xs">
                        SKU: {item.sku || "N/A"}
                      </Badge>
                      {item.size && (
                        <Badge variant="subtle" size="xs">
                          Size: {item.size}
                        </Badge>
                      )}
                      {item.color && (
                        <Badge variant="subtle" size="xs">
                          Color: {item.color}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-[10px] text-[#77796D]">
                      Quantity: {quantity}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-xs font-semibold text-[#292D22]">
                      {formatOrderCurrency(lineTotal, order.currency)}
                    </p>
                    <p className="mt-0.5 text-[10px] text-[#77796D]">
                      {formatOrderCurrency(item.price, order.currency)} each
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </DetailSection>

      <div className="grid gap-4 lg:grid-cols-2">
        <DetailSection icon={Clock3} title="Order history">
          {order.orderStatus === "cancelled" && (
            <div className="mb-4 rounded-xl border border-red-100 bg-red-50/70 p-3">
              <p className="text-xs font-semibold text-red-800">
                Order cancelled
              </p>
              <p className="mt-1 text-xs text-red-700">
                {order.cancellation?.reason || "No cancellation reason recorded."}
              </p>
              <p className="mt-1 text-[10px] text-red-700">
                Cancelled by {order.cancellation?.cancelledBy || "system"} ·{" "}
                {formatOrderDate(
                  order.cancellation?.cancelledAt || order.updatedAt,
                )}
              </p>
            </div>
          )}
          {order.orderStatus === "returned" && (
            <p className="mb-4 rounded-xl border border-[#EAE6D8] bg-[#F7F5EC] p-3 text-xs text-[#55584D]">
              This order has been returned. Verify the items were received
              before issuing any remaining refund.
            </p>
          )}
          {history.length === 0 ? (
            <p className="text-xs text-[#929487]">No status updates recorded.</p>
          ) : (
            <ol className="space-y-4">
              {history.map((entry, index) => {
                const entryMeta = getOrderStatusMeta(entry.status);
                return (
                  <li
                    key={`${entry.status}-${entry.timestamp || index}`}
                    className="relative flex gap-3"
                  >
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#F3F4EC] text-[#606B45]">
                      <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge variant={entryMeta.variant} size="xs">
                          {entryMeta.label}
                        </Badge>
                        <span className="text-[10px] text-[#929487]">
                          {formatOrderDate(entry.timestamp)}
                        </span>
                      </div>
                      {entry.note && (
                        <p className="mt-1.5 text-xs leading-relaxed text-[#55584D]">
                          {entry.note}
                        </p>
                      )}
                      {entry.updatedBy && (
                        <p className="mt-1 text-[10px] text-[#929487]">
                          Updated by {entry.updatedBy}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </DetailSection>

        <DetailSection icon={ReceiptText} title="Financial summary">
          <div className="space-y-3">
            <DetailLine
              label="Subtotal"
              value={formatOrderCurrency(order.subtotal, order.currency)}
            />
            <DetailLine
              label="Shipping"
              value={
                Number(order.shippingFee) > 0
                  ? formatOrderCurrency(order.shippingFee, order.currency)
                  : "Free"
              }
            />
            {Number(order.discount) > 0 && (
              <DetailLine
                label="Discount"
                value={`-${formatOrderCurrency(order.discount, order.currency)}`}
                valueClassName="text-emerald-700"
              />
            )}
            <DetailLine
              label="Tax"
              value={formatOrderCurrency(order.tax, order.currency)}
            />
            <div className="border-t border-[#EAE6D8] pt-3">
              <DetailLine
                label="Order total"
                value={formatOrderCurrency(order.totalAmount, order.currency)}
                valueClassName="text-base font-bold text-[#414B30]"
              />
            </div>
            {Number(order.refund?.amount || 0) > 0 && (
              <>
                <DetailLine
                  label="Refunded amount"
                  value={formatOrderCurrency(
                    order.refund.amount,
                    order.currency,
                  )}
                  valueClassName="text-purple-700"
                />
                <DetailLine
                  label="Remaining refundable"
                  value={formatOrderCurrency(remainingRefundable, order.currency)}
                  valueClassName="text-[#414B30]"
                />
                {order.refund?.refundedAt && (
                  <DetailLine
                    label="Refund date"
                    value={formatOrderDate(order.refund.refundedAt)}
                  />
                )}
                {order.refund?.reason && (
                  <DetailLine
                    label="Refund reason"
                    value={order.refund.reason}
                  />
                )}
              </>
            )}
          </div>
        </DetailSection>
      </div>
    </div>
  );
}

export default function OrderDetailsModal({ order, isOpen, onClose }) {
  const { authFetch } = useAuth();
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);
  const requestControllerRef = useRef(null);
  const orderId = order?._id || order?.id;

  const loadOrder = useCallback(async () => {
    if (!orderId) return;

    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    const requestId = ++requestIdRef.current;
    setDetails(null);
    setLoading(true);
    setError("");

    try {
      const response = await authFetch(`/api/admin/orders/${orderId}`, {
        signal: controller.signal,
      });
      const data = await response.json();

      if (!response.ok || !data.success || !data.order) {
        throw new Error(data.error || "Could not load order details");
      }

      if (requestId === requestIdRef.current) {
        setDetails(data.order);
      }
    } catch (loadError) {
      if (!controller.signal.aborted && requestId === requestIdRef.current) {
        setError(loadError.message || "Could not load order details");
      }
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [authFetch, orderId]);

  useEffect(() => {
    if (!isOpen || !orderId) return undefined;
    loadOrder();
    return () => {
      requestIdRef.current += 1;
      requestControllerRef.current?.abort();
    };
  }, [isOpen, loadOrder, orderId]);

  const orderNumber = details?.orderNumber || order?.orderNumber || "Order";

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title="Order details"
      description={orderNumber}
      icon={
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#606B45] text-white">
          <Package aria-hidden="true" className="h-4 w-4" />
        </span>
      }
      className="!max-w-5xl"
      bodyClassName="bg-[#FCFBF8] p-4 sm:p-6"
    >
      {loading ? (
        <div role="status" aria-label="Loading order details" className="space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-[#F0EDE3]" />
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="h-52 animate-pulse rounded-2xl bg-[#F0EDE3]" />
            <div className="h-52 animate-pulse rounded-2xl bg-[#F0EDE3]" />
          </div>
          <div className="h-44 animate-pulse rounded-2xl bg-[#F0EDE3]" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-2xl border border-red-100 bg-red-50/70 p-8 text-center"
        >
          <p className="text-sm font-semibold text-red-800">
            Could not load this order
          </p>
          <p className="max-w-md text-xs text-red-700">{error}</p>
          <Button size="sm" variant="outline" onClick={loadOrder}>
            Try again
          </Button>
        </div>
      ) : details ? (
        <OrderDetailsContent order={details} />
      ) : null}
    </Modal>
  );
}
