"use client";

import { useState, useEffect } from "react";
import { RotateCcw, XCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import {
  formatOrderCurrency,
  getAllowedNextStatuses,
  getOrderStatusMeta,
  getRemainingRefundableAmount,
} from "@/lib/order-status";
import {
  Alert,
  Badge,
  Button,
  FormField,
  Input,
  Modal,
  Select,
  Textarea,
} from "@/components/ui";
import { ConfirmDialog } from "@/components/feedback";
import { FormActions } from "@/components/forms";

/**
 * Shared operational modals for Admin Order Management and Order Details:
 * - Update Order Status (valid forward transitions only)
 * - Cancel Order (ConfirmDialog + optional audit reason)
 * - Process Refund (Full & Partial up to remaining refundable balance)
 */
export default function OrderActionModals({
  order,
  modalType, // "status" | "cancel" | "refund" | null
  onClose,
  onSuccess,
}) {
  const { authFetch, hasPermission } = useAuth();
  const { showToast } = useCart();

  // Status modal state
  const allowedNextStatuses = order
    ? getAllowedNextStatuses(order.orderStatus).filter(
        (status) =>
          status !== "cancelled" || hasPermission("orders.cancel"),
      )
    : [];
  const [newStatus, setNewStatus] = useState("");
  const [statusNote, setStatusNote] = useState("");
  const [submittingStatus, setSubmittingStatus] = useState(false);

  // Refund modal state
  const remainingRefundable = getRemainingRefundableAmount(order);
  const alreadyRefunded = Number(order?.refund?.amount || 0);
  const [refundType, setRefundType] = useState("full");
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [submittingRefund, setSubmittingRefund] = useState(false);

  // Cancel modal state
  const [cancelReason, setCancelReason] = useState("");
  const [submittingCancel, setSubmittingCancel] = useState(false);

  useEffect(() => {
    if (!order || !modalType) return;

    if (modalType === "status") {
      const next = getAllowedNextStatuses(order.orderStatus);
      setNewStatus(next[0] || "");
      setStatusNote("");
    } else if (modalType === "refund") {
      const remaining = getRemainingRefundableAmount(order);
      setRefundType("full");
      setRefundAmount(remaining.toFixed(2));
      setRefundReason("");
    } else if (modalType === "cancel") {
      setCancelReason("");
    }
  }, [order, modalType]);

  if (!order) return null;

  const orderId = order._id || order.id;
  const currentMeta = getOrderStatusMeta(order.orderStatus);

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    if (!newStatus || submittingStatus) return;

    setSubmittingStatus(true);
    try {
      const res = await authFetch(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: newStatus,
          note: statusNote.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update order status");
      }

      showToast(
        `Order ${order.orderNumber} updated to ${getOrderStatusMeta(newStatus).label}`,
        "success",
        "Status Updated"
      );
      onClose?.();
      onSuccess?.(data.order);
    } catch (err) {
      showToast(err.message || "Failed to update order status", "error", "Update Failed");
    } finally {
      setSubmittingStatus(false);
    }
  };

  const handleRefundSubmit = async (e) => {
    e.preventDefault();
    if (submittingRefund) return;

    const amountNum =
      refundType === "full" ? remainingRefundable : parseFloat(refundAmount);
    if (
      Number.isNaN(amountNum) ||
      amountNum <= 0 ||
      amountNum > remainingRefundable + 0.001
    ) {
      showToast(
        `Enter a valid amount up to ${formatOrderCurrency(remainingRefundable, order.currency)}`,
        "error",
        "Invalid Refund Amount"
      );
      return;
    }

    setSubmittingRefund(true);
    try {
      const res = await authFetch(`/api/admin/orders/${orderId}/refund`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(amountNum.toFixed(2)),
          reason: refundReason.trim() || "Admin approved refund",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to process refund");
      }

      showToast(
        `Refund of ${formatOrderCurrency(amountNum, order.currency)} processed`,
        "success",
        "Refund Issued"
      );
      onClose?.();
      onSuccess?.(data.order);
    } catch (err) {
      showToast(err.message || "Refund failed", "error", "Refund Error");
    } finally {
      setSubmittingRefund(false);
    }
  };

  const handleCancelConfirm = async () => {
    if (submittingCancel) return;

    setSubmittingCancel(true);
    try {
      const res = await authFetch(`/api/admin/orders/${orderId}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: cancelReason.trim() || "Cancelled by administrator",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to cancel order");
      }

      showToast(
        `Order ${order.orderNumber} cancelled`,
        "info",
        "Order Cancelled"
      );
      onClose?.();
      onSuccess?.(data.order);
    } catch (err) {
      showToast(err.message || "Failed to cancel order", "error", "Cancel Failed");
    } finally {
      setSubmittingCancel(false);
    }
  };

  return (
    <>
      {/* 1. Update Status Modal */}
      <Modal
        isOpen={modalType === "status"}
        onClose={() => !submittingStatus && onClose?.()}
        size="md"
        title="Update Order Status"
        description={`Order ${order.orderNumber}`}
      >
        {allowedNextStatuses.length === 0 ? (
          <div className="space-y-4">
            <Alert variant="neutral">
              This order is currently <strong>{currentMeta.label}</strong> and has no further valid status transitions.
            </Alert>
            <div className="flex justify-end">
              <Button variant="outline" size="sm" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleStatusSubmit} className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-xl bg-[#F7F5EC] border border-[#EAE6D8] text-xs">
              <span className="text-[#77796D]">Current Status</span>
              <Badge variant={currentMeta.variant} dot dotClassName={currentMeta.dotClass}>
                {currentMeta.label}
              </Badge>
            </div>

            <FormField
              label="Next Order Status"
              htmlFor="admin-next-status"
              required
              hint="Only valid forward workflow transitions are permitted."
            >
              <Select
                id="admin-next-status"
                size="sm"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                required
              >
                {allowedNextStatuses.map((statusKey) => (
                  <option key={statusKey} value={statusKey}>
                    {getOrderStatusMeta(statusKey).label}
                  </option>
                ))}
              </Select>
            </FormField>

            <FormField
              label="Audit Note (Optional)"
              htmlFor="admin-status-note"
            >
              <Textarea
                id="admin-status-note"
                size="sm"
                rows={3}
                value={statusNote}
                onChange={(e) => setStatusNote(e.target.value)}
                placeholder="e.g. Dispatched with courier tracking number..."
                className="bg-white resize-none"
              />
            </FormField>

            <Alert variant="warning">
              Order fulfillment status and payment status are managed independently.
            </Alert>

            <FormActions
              cancelLabel="Cancel"
              submitLabel={submittingStatus ? "Updating..." : "Save Status"}
              isSubmitting={submittingStatus}
              submitDisabled={!newStatus}
              onCancel={onClose}
            />
          </form>
        )}
      </Modal>

      {/* 2. Process Refund Modal */}
      <Modal
        isOpen={modalType === "refund"}
        onClose={() => !submittingRefund && onClose?.()}
        size="md"
        title="Process Refund"
        description={`Order ${order.orderNumber}`}
        icon={
          <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 flex items-center justify-center shrink-0">
            <RotateCcw className="w-4 h-4" />
          </div>
        }
      >
        <form onSubmit={handleRefundSubmit} className="space-y-4">
          <div className="p-3.5 rounded-xl bg-[#F7F5EC] border border-[#EAE6D8] text-xs space-y-1.5">
            <div className="flex justify-between text-[#77796D]">
              <span>Order Total</span>
              <strong className="text-[#292D22] font-mono">
                {formatOrderCurrency(order.totalAmount, order.currency)}
              </strong>
            </div>
            {alreadyRefunded > 0 && (
              <div className="flex justify-between text-purple-700">
                <span>Already Refunded</span>
                <span className="font-mono font-medium">
                  -{formatOrderCurrency(alreadyRefunded, order.currency)}
                </span>
              </div>
            )}
            <div className="flex justify-between pt-1.5 border-t border-[#EAE6D8] text-[#292D22] font-semibold">
              <span>Remaining Refundable</span>
              <span className="font-mono text-[#606B45]">
                {formatOrderCurrency(remainingRefundable, order.currency)}
              </span>
            </div>
          </div>

          <FormField label="Refund Type">
            <div className="grid grid-cols-2 gap-2.5">
              <Button
                variant={refundType === "full" ? "purple-outline" : "outline"}
                size="sm"
                onClick={() => {
                  setRefundType("full");
                  setRefundAmount(remainingRefundable.toFixed(2));
                }}
              >
                Full Balance
              </Button>
              <Button
                variant={refundType === "partial" ? "purple-outline" : "outline"}
                size="sm"
                onClick={() => {
                  setRefundType("partial");
                  setRefundAmount("");
                }}
              >
                Partial Amount
              </Button>
            </div>
          </FormField>

          <FormField
            label={`Refund Amount (${(order.currency || "usd").toUpperCase()})`}
            htmlFor="admin-refund-amount"
            required
            hint={`Maximum refundable balance: ${formatOrderCurrency(remainingRefundable, order.currency)}`}
          >
            <Input
              id="admin-refund-amount"
              type="number"
              size="sm"
              step="0.01"
              min="0.01"
              max={remainingRefundable}
              disabled={refundType === "full"}
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
              placeholder="0.00"
              className="bg-white font-mono"
              required
            />
          </FormField>

          <FormField
            label="Reason for Refund"
            htmlFor="admin-refund-reason"
            required
          >
            <Textarea
              id="admin-refund-reason"
              size="sm"
              rows={2}
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              placeholder="Customer return, damaged item, etc."
              className="bg-white resize-none"
              required
            />
          </FormField>

          <Alert variant="purple">
            {order.paymentMethod === "stripe"
              ? "This issues a real refund through Stripe and updates the payment ledger. Full refunds also cancel the order and restore stock."
              : "This records a manual refund for Cash on Delivery. Full refunds also cancel the order and restore stock."}
          </Alert>

          <FormActions
            cancelLabel="Cancel"
            submitLabel={submittingRefund ? "Processing..." : "Authorize Refund"}
            submitVariant="purple"
            isSubmitting={submittingRefund}
            onCancel={onClose}
          />
        </form>
      </Modal>

      {/* 3. Cancel Order Confirmation Dialog */}
      <ConfirmDialog
        isOpen={modalType === "cancel"}
        onClose={onClose}
        onConfirm={handleCancelConfirm}
        isLoading={submittingCancel}
        variant="danger"
        icon={<XCircle className="w-6 h-6" />}
        title={`Cancel Order ${order.orderNumber}?`}
        description="Cancelling this order is permanent and automatically restores any deducted inventory."
        confirmLabel="Confirm Cancellation"
        cancelLabel="Keep Order"
      >
        <div className="space-y-3">
          {["paid", "partially_refunded"].includes(order.paymentStatus) && (
            <Alert variant="warning">
              This order has captured payment. Cancelling does not automatically refund the customer—issue a refund separately if needed.
            </Alert>
          )}
          <FormField
            label="Cancellation Reason (Optional)"
            htmlFor="admin-cancel-reason"
          >
            <Textarea
              id="admin-cancel-reason"
              size="sm"
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Out of stock, customer request, duplicate order..."
              className="bg-white resize-none"
            />
          </FormField>
        </div>
      </ConfirmDialog>
    </>
  );
}
