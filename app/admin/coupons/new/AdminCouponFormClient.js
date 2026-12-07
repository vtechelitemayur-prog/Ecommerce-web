"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Button, Card, FormField, Input, Select, Textarea, Checkbox, Alert } from "@/components/ui";
import { PageHeader } from "@/components/layout";
import { LoadingState } from "@/components/feedback";

const EMPTY_FORM = {
  code: "",
  description: "",
  discountType: "percentage",
  discountValue: "",
  minOrderAmount: "",
  maxDiscount: "",
  startDate: "",
  expiryDate: "",
  usageLimit: "",
  perUserLimit: "",
  firstOrderOnly: false,
  isActive: true,
  applicableCategories: "",
};

export default function AdminCouponFormClient({ mode = "create", couponId }) {
  const router = useRouter();
  const { authFetch } = useAuth();

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [loading, setLoading] = useState(mode === "edit");

  useEffect(() => {
    if (mode !== "edit" || !couponId) return;
    authFetch(`/api/coupons/${couponId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.success && data.coupon) {
          const c = data.coupon;
          setForm({
            code: c.code || "",
            description: c.description || "",
            discountType: c.discountType || "percentage",
            discountValue: c.discountValue ?? "",
            minOrderAmount: c.minOrderAmount || "",
            maxDiscount: c.maxDiscount || "",
            startDate: c.startDate ? c.startDate.slice(0, 10) : "",
            expiryDate: c.expiryDate ? c.expiryDate.slice(0, 10) : "",
            usageLimit: c.usageLimit ?? "",
            perUserLimit: c.perUserLimit ?? "",
            firstOrderOnly: c.firstOrderOnly || false,
            isActive: c.isActive !== false,
            applicableCategories: (c.applicableCategories || []).join(", "),
          });
        }
      })
      .finally(() => setLoading(false));
  }, [mode, couponId, authFetch]);

  const set = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => { const n = { ...prev }; delete n[field]; return n; });
    setSubmitError("");
  };

  const validate = () => {
    const e = {};
    if (mode === "create") {
      if (!form.code.trim()) {
        e.code = "Coupon code is required";
      } else if (!/^[A-Z0-9_-]{3,32}$/i.test(form.code.trim())) {
        e.code = "3–32 alphanumeric characters (letters, numbers, _ or -)";
      }
    }
    if (form.discountType !== "free_shipping") {
      const v = Number(form.discountValue);
      if (!form.discountValue || isNaN(v) || v <= 0)
        e.discountValue = "Enter a positive discount value";
      if ((form.discountType === "percentage" || form.discountType === "first_order") && v > 100)
        e.discountValue = "Percentage cannot exceed 100";
    }
    if (form.startDate && form.expiryDate && new Date(form.startDate) >= new Date(form.expiryDate))
      e.expiryDate = "Expiry must be after start date";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setSubmitError("");

    const payload = {
      ...(mode === "create" ? { code: form.code.trim().toUpperCase() } : {}),
      description: form.description.trim(),
      discountType: form.discountType,
      discountValue: form.discountType === "free_shipping" ? 0 : Number(form.discountValue),
      minOrderAmount: form.minOrderAmount ? Number(form.minOrderAmount) : 0,
      maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : null,
      startDate: form.startDate || null,
      expiryDate: form.expiryDate || null,
      usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
      perUserLimit: form.perUserLimit ? Number(form.perUserLimit) : null,
      firstOrderOnly: form.firstOrderOnly,
      isActive: form.isActive,
      applicableCategories: form.applicableCategories
        ? form.applicableCategories.split(",").map((s) => s.trim()).filter(Boolean)
        : [],
    };

    try {
      const url = mode === "edit" ? `/api/coupons/${couponId}` : "/api/coupons";
      const method = mode === "edit" ? "PUT" : "POST";
      const res = await authFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Failed to save coupon");
      router.push(`/admin/coupons/${data.coupon._id}`);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState fullScreen message="" />;

  const isEdit = mode === "edit";
  const showMaxDiscount = form.discountType === "percentage" || form.discountType === "first_order";

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader
        variant="admin"
        backHref="/admin/coupons"
        backLabel="Back to Coupons"
        title={isEdit ? `Edit ${form.code || "Coupon"}` : "Create Coupon"}
      />

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* General */}
        <Card padding="md">
          <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-4">
            General Information
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {!isEdit && (
              <FormField label="Coupon Code" htmlFor="f-code" required error={errors.code}>
                <Input
                  id="f-code"
                  value={form.code}
                  onChange={(e) => set("code", e.target.value.toUpperCase())}
                  placeholder="WELCOME10"
                  error={Boolean(errors.code)}
                />
              </FormField>
            )}
            <FormField label="Status">
              <div className="flex items-center gap-2 mt-2">
                <Checkbox
                  id="f-active"
                  checked={form.isActive}
                  onChange={(e) => set("isActive", e.target.checked)}
                />
                <label htmlFor="f-active" className="text-sm text-[#292D22] cursor-pointer select-none">
                  Active
                </label>
              </div>
            </FormField>
            <FormField label="Description" htmlFor="f-desc" className={isEdit ? "sm:col-span-2" : "sm:col-span-2"}>
              <Textarea
                id="f-desc"
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
                placeholder="Brief description of this coupon..."
                rows={2}
              />
            </FormField>
          </div>
        </Card>

        {/* Discount */}
        <Card padding="md">
          <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-4">
            Discount Configuration
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Discount Type" htmlFor="f-type" required>
              <Select
                id="f-type"
                value={form.discountType}
                onChange={(e) => set("discountType", e.target.value)}
              >
                <option value="percentage">Percentage Discount</option>
                <option value="fixed">Fixed Amount Discount</option>
                <option value="free_shipping">Free Shipping</option>
                <option value="first_order">First Order Discount</option>
              </Select>
            </FormField>

            {form.discountType !== "free_shipping" && (
              <FormField
                label={showMaxDiscount ? "Discount %" : "Discount Amount ($)"}
                htmlFor="f-value"
                required
                error={errors.discountValue}
              >
                <Input
                  id="f-value"
                  type="number"
                  min="0"
                  max={showMaxDiscount ? "100" : undefined}
                  step="0.01"
                  value={form.discountValue}
                  onChange={(e) => set("discountValue", e.target.value)}
                  placeholder={showMaxDiscount ? "10" : "20.00"}
                  error={Boolean(errors.discountValue)}
                />
              </FormField>
            )}

            <FormField label="Minimum Order Amount ($)" htmlFor="f-min">
              <Input
                id="f-min"
                type="number"
                min="0"
                step="0.01"
                value={form.minOrderAmount}
                onChange={(e) => set("minOrderAmount", e.target.value)}
                placeholder="0.00"
              />
            </FormField>

            {showMaxDiscount && (
              <FormField label="Maximum Discount ($)" htmlFor="f-maxd">
                <Input
                  id="f-maxd"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.maxDiscount}
                  onChange={(e) => set("maxDiscount", e.target.value)}
                  placeholder="No limit"
                />
              </FormField>
            )}
          </div>
        </Card>

        {/* Validity */}
        <Card padding="md">
          <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-4">
            Validity Period
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Start Date" htmlFor="f-start">
              <Input
                id="f-start"
                type="date"
                value={form.startDate}
                onChange={(e) => set("startDate", e.target.value)}
              />
            </FormField>
            <FormField label="Expiry Date" htmlFor="f-expiry" error={errors.expiryDate}>
              <Input
                id="f-expiry"
                type="date"
                value={form.expiryDate}
                onChange={(e) => set("expiryDate", e.target.value)}
                error={Boolean(errors.expiryDate)}
              />
            </FormField>
          </div>
        </Card>

        {/* Usage Limits */}
        <Card padding="md">
          <h3 className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-4">
            Usage Limits
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Total Usage Limit" htmlFor="f-ulimit" hint="Leave empty for unlimited">
              <Input
                id="f-ulimit"
                type="number"
                min="1"
                step="1"
                value={form.usageLimit}
                onChange={(e) => set("usageLimit", e.target.value)}
                placeholder="Unlimited"
              />
            </FormField>
            <FormField label="Per-Customer Limit" htmlFor="f-plimit" hint="Leave empty for unlimited">
              <Input
                id="f-plimit"
                type="number"
                min="1"
                step="1"
                value={form.perUserLimit}
                onChange={(e) => set("perUserLimit", e.target.value)}
                placeholder="Unlimited"
              />
            </FormField>
            <FormField
              label="Applicable Categories"
              htmlFor="f-cats"
              hint="Comma-separated. Leave empty for all categories."
              className="sm:col-span-2"
            >
              <Input
                id="f-cats"
                value={form.applicableCategories}
                onChange={(e) => set("applicableCategories", e.target.value)}
                placeholder="Shirts, Pants, Accessories"
              />
            </FormField>
            <div className="sm:col-span-2 flex items-center gap-2">
              <Checkbox
                id="f-firstorder"
                checked={form.firstOrderOnly}
                onChange={(e) => set("firstOrderOnly", e.target.checked)}
              />
              <label htmlFor="f-firstorder" className="text-sm text-[#292D22] cursor-pointer select-none">
                First order only
              </label>
            </div>
          </div>
        </Card>

        {submitError && <Alert variant="error">{submitError}</Alert>}

        <div className="flex gap-3">
          <Button type="submit" loading={submitting}>
            {isEdit ? "Save Changes" : "Create Coupon"}
          </Button>
          <Button type="button" variant="outline" href="/admin/coupons">
            Cancel
          </Button>
        </div>
      </form>
    </div>
  );
}
