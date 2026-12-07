"use client";

import { useState, useEffect } from "react";
import { Edit, Tag, Calendar, Users, BarChart2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button, Badge, Card } from "@/components/ui";
import { PageHeader } from "@/components/layout";
import { LoadingState, ErrorState } from "@/components/feedback";

function Row({ label, value }) {
  return (
    <div className="flex justify-between items-start py-2.5 border-b border-[#F7F5EC] last:border-0 gap-4">
      <span className="text-xs text-stone-500 shrink-0">{label}</span>
      <span className="text-xs font-medium text-[#292D22] text-right">{value ?? "—"}</span>
    </div>
  );
}

function statusBadge(coupon) {
  const s = coupon.status;
  const map = { active: "olive", inactive: "subtle", expired: "error", scheduled: "warning", exhausted: "error" };
  return <Badge variant={map[s] || "subtle"} className="capitalize">{s}</Badge>;
}

export default function AdminCouponDetailClient({ couponId }) {
  const { authFetch, hasPermission } = useAuth();
  const [coupon, setCoupon] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    authFetch(`/api/coupons/${couponId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setCoupon(data.coupon);
        else setError(data.error || "Failed to load coupon");
      })
      .catch(() => setError("Failed to load coupon"))
      .finally(() => setLoading(false));
  }, [couponId, authFetch]);

  if (loading) return <LoadingState fullScreen message="" />;
  if (error) return <ErrorState message={error} />;
  if (!coupon) return null;

  const discountLabel =
    coupon.discountType === "percentage" || coupon.discountType === "first_order"
      ? `${coupon.discountValue}%`
      : coupon.discountType === "fixed"
      ? `$${Number(coupon.discountValue).toFixed(2)}`
      : "Free Shipping";

  const remaining =
    coupon.usageLimit != null
      ? Math.max(0, coupon.usageLimit - coupon.usedCount - (coupon.reservedCount || 0))
      : "Unlimited";

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader
        variant="admin"
        backHref="/admin/coupons"
        backLabel="Back to Coupons"
        title={coupon.code}
        badge={statusBadge(coupon)}
        actions={
          hasPermission("coupons.edit") && (
            <Button
              href={`/admin/coupons/${couponId}/edit`}
              leftIcon={<Edit className="w-4 h-4" />}
              variant="outline"
              size="sm"
            >
              Edit Coupon
            </Button>
          )
        }
      />

      {/* Header card */}
      <Card padding="md">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-10 h-10 rounded-xl bg-[#EAE6D8] flex items-center justify-center shrink-0">
            <Tag className="w-5 h-5 text-[#606B45]" />
          </div>
          <div>
            <p className="font-mono font-bold text-xl text-[#292D22] tracking-widest">{coupon.code}</p>
            <p className="text-xs text-stone-500 mt-0.5">{coupon.description || "No description"}</p>
          </div>
        </div>
      </Card>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Redeemed", value: coupon.usedCount, icon: BarChart2 },
          { label: "Reserved", value: coupon.reservedCount || 0, icon: Users },
          { label: "Remaining", value: remaining, icon: Calendar },
        ].map(({ label, value, icon: Icon }) => (
          <Card key={label} padding="sm" className="text-center">
            <Icon className="w-4 h-4 text-[#606B45] mx-auto mb-1" />
            <p className="text-lg font-bold text-[#292D22]">{value}</p>
            <p className="text-[11px] text-stone-400">{label}</p>
          </Card>
        ))}
      </div>

      {/* Details */}
      <Card padding="md">
        <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-3">
          Coupon Details
        </h3>
        <Row label="Discount Type" value={<span className="capitalize">{coupon.discountType.replace(/_/g, " ")}</span>} />
        <Row label="Discount Value" value={<span className="text-[#606B45] font-semibold">{discountLabel}</span>} />
        {coupon.maxDiscount && <Row label="Maximum Discount" value={`$${coupon.maxDiscount}`} />}
        <Row label="Minimum Order" value={coupon.minOrderAmount > 0 ? `$${coupon.minOrderAmount}` : "None"} />
        <Row label="Start Date" value={coupon.startDate ? new Date(coupon.startDate).toLocaleDateString() : "Immediate"} />
        <Row label="Expiry Date" value={coupon.expiryDate ? new Date(coupon.expiryDate).toLocaleDateString() : "No expiry"} />
        <Row label="Total Usage Limit" value={coupon.usageLimit ?? "Unlimited"} />
        <Row label="Per-Customer Limit" value={coupon.perUserLimit ?? "Unlimited"} />
        <Row label="First Order Only" value={coupon.firstOrderOnly ? "Yes" : "No"} />
        {coupon.applicableCategories?.length > 0 && (
          <Row label="Applicable Categories" value={coupon.applicableCategories.join(", ")} />
        )}
        <Row label="Created" value={new Date(coupon.createdAt).toLocaleString()} />
      </Card>
    </div>
  );
}
