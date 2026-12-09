"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ShoppingCart, Trash2 } from "lucide-react";
import {
  Badge,
  Button,
  Modal,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { ConfirmDialog, EmptyState } from "@/components/feedback";
import { formatOrderDate } from "@/lib/order-status";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80";

/**
 * Read-only active-cart viewer for a customer. Admins can remove a single
 * product or clear the entire cart (both behind a confirmation). Quantity
 * editing is intentionally not provided and product stock is never touched.
 */
export default function CustomerCartModal({
  isOpen,
  customer,
  cart,
  loading,
  error,
  canEdit,
  busy,
  onClose,
  onRetry,
  onRemoveItem,
  onClearCart,
}) {
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    if (!isOpen) setConfirm(null);
  }, [isOpen]);

  const items = cart?.items || [];
  const totalValue = Number(cart?.totalValue) || 0;

  const handleConfirm = async () => {
    if (!confirm || busy) return;
    if (confirm.type === "clear") {
      await onClearCart();
    } else if (confirm.item) {
      await onRemoveItem(confirm.item);
    }
    setConfirm(null);
  };

  const confirmDescription =
    confirm?.type === "clear"
      ? `All products will be removed from ${customer?.name || "this customer"}'s cart. This cannot be undone.`
      : confirm?.item
        ? `${confirm.item.name}${
            confirm.item.size
              ? ` (${confirm.item.size}${
                  confirm.item.color ? ` · ${confirm.item.color}` : ""
                })`
              : ""
          } will be removed from the customer's cart.`
        : "";

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={busy ? undefined : onClose}
        title={customer ? `${customer.name} — Active Cart` : "Active Cart"}
        description={
          loading
            ? "Loading cart…"
            : items.length
              ? `${items.length} item${items.length === 1 ? "" : "s"} · Total $${totalValue.toFixed(2)} · Last activity ${formatOrderDate(cart?.updatedAt)}`
              : "No products in this cart."
        }
        size="xl"
        closeOnBackdrop={!busy}
        footer={
          <div className="flex w-full items-center justify-between gap-3">
            <Button
              type="button"
              variant="danger-outline"
              size="sm"
              disabled={!canEdit || busy || items.length === 0}
              onClick={() => setConfirm({ type: "clear" })}
              leftIcon={<Trash2 className="w-3.5 h-3.5" />}
            >
              Clear Entire Cart
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={busy}
            >
              Close
            </Button>
          </div>
        }
      >
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-16 w-full" />
            ))}
          </div>
        ) : error ? (
          <EmptyState
            bordered={false}
            icon={<ShoppingCart className="w-6 h-6" />}
            title="Could not load cart"
            description={error}
            action={
              <Button type="button" variant="outline" size="sm" onClick={onRetry}>
                Try again
              </Button>
            }
          />
        ) : items.length === 0 ? (
          <EmptyState
            bordered={false}
            icon={<ShoppingCart className="w-6 h-6" />}
            title="Cart is empty"
            description="This customer has no products in their active cart."
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden sm:block">
              <Table>
                <TableHeader>
                  <TableRow interactive={false}>
                    <TableHead>Product</TableHead>
                    <TableHead>Variant</TableHead>
                    <TableHead className="text-center">Qty</TableHead>
                    <TableHead className="text-right">Price</TableHead>
                    <TableHead className="text-right">Line Total</TableHead>
                    {canEdit && (
                      <TableHead className="text-right">Action</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.cartItemId}>
                      <TableCell>
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-lg border border-[#EAE6D8] bg-[#EAE6D8]">
                            <Image
                              src={item.image || FALLBACK_IMAGE}
                              alt={item.name || "Product"}
                              fill
                              className="object-cover"
                              unoptimized
                            />
                          </div>
                          <span className="truncate font-medium text-[#292D22] text-xs sm:text-sm">
                            {item.name || "Product"}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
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
                          {!item.size && !item.color && (
                            <span className="text-xs text-[#77796D]">—</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-center text-xs sm:text-sm text-[#292D22]">
                        {item.quantity}
                      </TableCell>
                      <TableCell className="text-right text-xs sm:text-sm text-[#292D22]">
                        ${Number(item.price).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right text-xs sm:text-sm font-semibold text-[#292D22]">
                        ${Number(item.lineTotal).toFixed(2)}
                      </TableCell>
                      {canEdit && (
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            disabled={busy}
                            aria-label={`Remove ${item.name}`}
                            className="hover:text-red-500 hover:bg-red-50"
                            onClick={() => setConfirm({ type: "item", item })}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Mobile cards */}
            <div className="sm:hidden divide-y divide-[#EAE6D8]">
              {items.map((item) => (
                <div key={item.cartItemId} className="flex gap-3 py-3">
                  <div className="relative h-16 w-14 shrink-0 overflow-hidden rounded-lg border border-[#EAE6D8] bg-[#EAE6D8]">
                    <Image
                      src={item.image || FALLBACK_IMAGE}
                      alt={item.name || "Product"}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#292D22]">
                      {item.name || "Product"}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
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
                    <div className="mt-1.5 flex items-center justify-between text-xs text-[#77796D]">
                      <span>
                        Qty {item.quantity} × ${Number(item.price).toFixed(2)}
                      </span>
                      <span className="font-semibold text-[#292D22]">
                        ${Number(item.lineTotal).toFixed(2)}
                      </span>
                    </div>
                  </div>
                  {canEdit && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={busy}
                      aria-label={`Remove ${item.name}`}
                      className="shrink-0 hover:text-red-500 hover:bg-red-50"
                      onClick={() => setConfirm({ type: "item", item })}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#EAE6D8] pt-3">
              <span className="text-xs font-medium text-[#77796D]">
                Total cart value
              </span>
              <span className="font-heading text-base font-semibold text-[#292D22]">
                ${totalValue.toFixed(2)}
              </span>
            </div>
          </>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirm)}
        onClose={() => !busy && setConfirm(null)}
        onConfirm={handleConfirm}
        isLoading={busy}
        variant="danger"
        title={
          confirm?.type === "clear"
            ? "Clear entire cart?"
            : "Remove product from cart?"
        }
        description={confirmDescription}
        confirmLabel={confirm?.type === "clear" ? "Clear cart" : "Remove"}
      />
    </>
  );
}
