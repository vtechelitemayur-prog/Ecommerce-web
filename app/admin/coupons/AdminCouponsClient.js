"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Plus,
  Search,
  Tag,
  Edit,
  Trash2,
  Eye,
  ToggleLeft,
  ToggleRight,
  RefreshCw,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  Button,
  Badge,
  Card,
  Input,
  FilterSelect,
  Pagination,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Skeleton,
  Modal,
  Select,
  FormField,
  Textarea,
  Checkbox,
  Alert,
} from "@/components/ui";
import { ConfirmDialog } from "@/components/feedback";
import { PageHeader } from "@/components/layout";
import CouponSectionTabs from "@/components/admin/coupons/CouponSectionTabs";

// ─── Constants ───────────────────────────────────────────────────────────────

const STATUS_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "expired", label: "Expired" },
  { value: "scheduled", label: "Scheduled" },
];

const TYPE_OPTIONS = [
  { value: "", label: "All Types" },
  { value: "percentage", label: "Percentage" },
  { value: "fixed", label: "Fixed Amount" },
  { value: "free_shipping", label: "Free Shipping" },
  { value: "first_order", label: "First Order" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "expiry", label: "Expiry Date" },
];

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
  isPublic: false,
  applicableCategories: "",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function statusBadge(coupon) {
  const s = coupon.status;
  const map = {
    active: "success",
    inactive: "subtle",
    expired: "danger",
    scheduled: "warning",
    exhausted: "danger",
  };
  return (
    <Badge variant={map[s] || "subtle"} size="sm" className="capitalize">
      {s}
    </Badge>
  );
}

function discountLabel(coupon) {
  if (
    coupon.discountType === "percentage" ||
    coupon.discountType === "first_order"
  ) {
    return `${coupon.discountValue}%`;
  }
  if (coupon.discountType === "fixed") {
    return `$${Number(coupon.discountValue).toFixed(2)}`;
  }
  if (coupon.discountType === "free_shipping") {
    return "Free Shipping";
  }
  return coupon.discountValue;
}

function couponTypeLabel(type) {
  const labels = {
    percentage: "Percentage",
    fixed: "Fixed Amount",
    free_shipping: "Free Shipping",
    first_order: "First Order",
  };
  return labels[type] || type?.replace(/_/g, " ") || "Unknown";
}

function formatCouponDate(value, options = { dateStyle: "medium" }) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString(undefined, options);
}

function CouponActions({
  coupon,
  canEdit,
  canDelete,
  actionLoading,
  onView,
  onEdit,
  onToggleActive,
  onDelete,
}) {
  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() => onView(coupon)}
        title={`View ${coupon.code}`}
        aria-label={`View ${coupon.code}`}
      >
        <Eye className="h-4 w-4" />
      </Button>
      {canEdit && (
        <>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() => onEdit(coupon)}
            title={`Edit ${coupon.code}`}
            aria-label={`Edit ${coupon.code}`}
          >
            <Edit className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            loading={actionLoading === coupon._id}
            onClick={() => onToggleActive(coupon)}
            title={coupon.isActive ? "Deactivate coupon" : "Activate coupon"}
            aria-label={`${coupon.isActive ? "Deactivate" : "Activate"} ${coupon.code}`}
          >
            {coupon.isActive ? (
              <ToggleRight className="h-4 w-4 text-[#606B45]" />
            ) : (
              <ToggleLeft className="h-4 w-4 text-stone-400" />
            )}
          </Button>
        </>
      )}
      {canDelete && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={() => onDelete(coupon)}
          title={`Delete ${coupon.code}`}
          aria-label={`Delete ${coupon.code}`}
        >
          <Trash2 className="h-4 w-4 text-red-500" />
        </Button>
      )}
    </div>
  );
}

function CouponDetailField({ label, children }) {
  return (
    <div className="min-w-0">
      <p className="text-[11px] font-medium uppercase tracking-wide text-[#77796D]">
        {label}
      </p>
      <div className="mt-1 break-words text-sm font-medium text-[#292D22]">
        {children ?? "—"}
      </div>
    </div>
  );
}

function CouponDetailSection({ title, children }) {
  return (
    <section className="rounded-2xl border border-[#EAE6D8] bg-white p-4 sm:p-5">
      <h3 className="mb-4 border-b border-[#F0EEE5] pb-3 text-xs font-semibold uppercase tracking-wider text-[#606B45]">
        {title}
      </h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function CouponDetailsModal({
  isOpen,
  couponId,
  onClose,
  onEdit,
  onToggleActive,
  canEdit,
  actionLoading,
}) {
  const { authFetch } = useAuth();
  const [coupon, setCoupon] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!isOpen || !couponId) return undefined;

    const controller = new AbortController();
    setCoupon(null);
    setLoading(true);
    setError("");

    async function loadCoupon() {
      try {
        const response = await authFetch(`/api/coupons/${couponId}`, {
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok || !data.success || !data.coupon) {
          throw new Error(data.error || "Could not load coupon details");
        }
        setCoupon(data.coupon);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(loadError.message || "Could not load coupon details");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadCoupon();
    return () => controller.abort();
  }, [authFetch, couponId, isOpen, reloadKey]);

  const handleToggleActive = async () => {
    const updatedCoupon = await onToggleActive(coupon);
    if (updatedCoupon) {
      setCoupon(updatedCoupon);
      setReloadKey((key) => key + 1);
    } else {
      setError("Could not update coupon status. Please try again.");
    }
  };

  const remainingUses =
    coupon?.usageLimit == null
      ? "Unlimited"
      : Math.max(
          0,
          Number(coupon.usageLimit) -
            Number(coupon.usedCount || 0) -
            Number(coupon.reservedCount || 0),
        );
  const applicableProducts = Array.isArray(coupon?.applicableProducts)
    ? coupon.applicableProducts
    : [];
  const applicableCategories = Array.isArray(coupon?.applicableCategories)
    ? coupon.applicableCategories
    : [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Coupon Details"
      description={coupon?.code || "Review coupon rules and usage"}
      size="xl"
      className="max-h-[90vh]"
      bodyClassName="space-y-4 bg-[#FAF9F5] p-4 sm:p-6"
      footer={
        <div className="flex w-full flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
          {coupon && canEdit && (
            <>
              <Button
                type="button"
                variant="subtle"
                loading={actionLoading === coupon._id}
                onClick={handleToggleActive}
                leftIcon={
                  coupon.isActive ? (
                    <ToggleLeft className="h-4 w-4" />
                  ) : (
                    <ToggleRight className="h-4 w-4" />
                  )
                }
              >
                {coupon.isActive ? "Deactivate" : "Activate"}
              </Button>
              <Button
                type="button"
                onClick={() => onEdit(coupon)}
                leftIcon={<Edit className="h-4 w-4" />}
              >
                Edit Coupon
              </Button>
            </>
          )}
        </div>
      }
    >
      {loading ? (
        <div className="space-y-4" aria-label="Loading coupon details">
          <Skeleton className="h-28 w-full" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-36 w-full sm:col-span-2" />
          </div>
        </div>
      ) : error ? (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Try again
            </Button>
          </div>
        </Alert>
      ) : coupon ? (
        <>
          <section className="rounded-2xl border border-[#DDE2D0] bg-gradient-to-br from-[#F4F6EE] to-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#77796D]">
                  Coupon code
                </p>
                <p className="mt-1 break-all font-mono text-xl font-bold tracking-wider text-[#414B30] sm:text-2xl">
                  {coupon.code}
                </p>
                <p className="mt-2 text-sm text-[#77796D]">
                  {coupon.description || "No description provided"}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {statusBadge(coupon)}
                <Badge
                  variant={coupon.isPublic ? "success" : "neutral"}
                  size="sm"
                >
                  {coupon.isPublic ? "Public" : "Private"}
                </Badge>
              </div>
            </div>
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <CouponDetailSection title="Basic Information">
              <CouponDetailField label="Discount type">
                {couponTypeLabel(coupon.discountType)}
              </CouponDetailField>
              <CouponDetailField label="Discount value">
                <span className="text-[#606B45]">{discountLabel(coupon)}</span>
              </CouponDetailField>
            </CouponDetailSection>

            <CouponDetailSection title="Discount Rules">
              <CouponDetailField label="Minimum order">
                {`$${Number(coupon.minOrderAmount || 0).toFixed(2)}`}
              </CouponDetailField>
              <CouponDetailField label="Maximum discount">
                {coupon.maxDiscount == null
                  ? "No limit"
                  : `$${Number(coupon.maxDiscount).toFixed(2)}`}
              </CouponDetailField>
              <CouponDetailField label="Applicable products">
                {applicableProducts.length
                  ? `${applicableProducts.length} selected product${applicableProducts.length === 1 ? "" : "s"}`
                  : "All products"}
              </CouponDetailField>
              <CouponDetailField label="Applicable categories">
                {applicableCategories.length
                  ? applicableCategories.join(", ")
                  : "All categories"}
              </CouponDetailField>
              <CouponDetailField label="First order only">
                {coupon.firstOrderOnly ? "Yes" : "No"}
              </CouponDetailField>
            </CouponDetailSection>

            <CouponDetailSection title="Usage Information">
              <CouponDetailField label="Total usage limit">
                {coupon.usageLimit ?? "Unlimited"}
              </CouponDetailField>
              <CouponDetailField label="Successful redemptions">
                {coupon.usedCount ?? 0}
              </CouponDetailField>
              <CouponDetailField label="Reserved uses">
                {coupon.reservedCount ?? 0}
              </CouponDetailField>
              <CouponDetailField label="Remaining uses">
                {remainingUses}
              </CouponDetailField>
              <CouponDetailField label="Per-customer limit">
                {coupon.perUserLimit ?? "Unlimited"}
              </CouponDetailField>
            </CouponDetailSection>

            <CouponDetailSection title="Validity & History">
              <CouponDetailField label="Start date">
                {coupon.startDate
                  ? formatCouponDate(coupon.startDate)
                  : "Immediately"}
              </CouponDetailField>
              <CouponDetailField label="Expiry date">
                {coupon.expiryDate
                  ? formatCouponDate(coupon.expiryDate)
                  : "No expiry"}
              </CouponDetailField>
              <CouponDetailField label="Created">
                {formatCouponDate(coupon.createdAt, {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </CouponDetailField>
              <CouponDetailField label="Last updated">
                {formatCouponDate(coupon.updatedAt, {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </CouponDetailField>
            </CouponDetailSection>
          </div>
        </>
      ) : null}
    </Modal>
  );
}

// ─── Create / Edit Coupon Modal Form ────────────────────────────────────────

function CouponFormModal({ isOpen, onClose, onSaved, editCoupon }) {
  const { authFetch } = useAuth();
  const isEdit = Boolean(editCoupon);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    if (isEdit && editCoupon) {
      setForm({
        code: editCoupon.code || "",
        description: editCoupon.description || "",
        discountType: editCoupon.discountType || "percentage",
        discountValue: editCoupon.discountValue ?? "",
        minOrderAmount: editCoupon.minOrderAmount ?? "",
        maxDiscount: editCoupon.maxDiscount ?? "",
        startDate: editCoupon.startDate ? editCoupon.startDate.slice(0, 10) : "",
        expiryDate: editCoupon.expiryDate ? editCoupon.expiryDate.slice(0, 10) : "",
        usageLimit: editCoupon.usageLimit ?? "",
        perUserLimit: editCoupon.perUserLimit ?? "",
        firstOrderOnly: editCoupon.firstOrderOnly || false,
        isActive: editCoupon.isActive !== false,
        isPublic: editCoupon.isPublic || false,
        applicableCategories: (editCoupon.applicableCategories || []).join(", "),
      });
    } else {
      setForm(EMPTY_FORM);
    }
    setErrors({});
    setSubmitError("");
  }, [isOpen, isEdit, editCoupon]);

  const set = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => { const n = { ...prev }; delete n[field]; return n; });
    setSubmitError("");
  };

  const validate = () => {
    const e = {};
    if (!isEdit) {
      if (!form.code.trim()) {
        e.code = "Coupon code is required";
      } else if (!/^[A-Z0-9_-]{3,32}$/i.test(form.code.trim())) {
        e.code = "3–32 alphanumeric characters (letters, numbers, _ or -)";
      }
    }
    if (form.discountType !== "free_shipping") {
      const v = Number(form.discountValue);
      if (!String(form.discountValue).trim() || isNaN(v) || v <= 0)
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
      description: form.description.trim(),
      discountType: form.discountType,
      discountValue: form.discountType === "free_shipping" ? 0 : Number(form.discountValue),
      minOrderAmount: form.minOrderAmount !== "" ? Number(form.minOrderAmount) : 0,
      maxDiscount: form.maxDiscount !== "" ? Number(form.maxDiscount) : null,
      startDate: form.startDate || null,
      expiryDate: form.expiryDate || null,
      usageLimit: form.usageLimit !== "" ? Number(form.usageLimit) : null,
      perUserLimit: form.perUserLimit !== "" ? Number(form.perUserLimit) : null,
      firstOrderOnly: form.firstOrderOnly,
      isActive: form.isActive,
      isPublic: form.isPublic,
      applicableCategories: form.applicableCategories
        ? form.applicableCategories.split(",").map((s) => s.trim()).filter(Boolean)
        : [],
    };

    if (!isEdit) payload.code = form.code.trim().toUpperCase();

    try {
      const url = isEdit ? `/api/coupons/${editCoupon._id}` : "/api/coupons";
      const method = isEdit ? "PUT" : "POST";
      const res = await authFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || `Failed to ${isEdit ? "update" : "create"} coupon`);
      onSaved(data.coupon);
    } catch (err) {
      setSubmitError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const showMaxDiscount = form.discountType === "percentage" || form.discountType === "first_order";

  return (
    <Modal
      isOpen={isOpen}
      onClose={submitting ? undefined : onClose}
      title={isEdit ? `Edit Coupon — ${editCoupon?.code}` : "Create New Coupon"}
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* General */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Coupon Code" htmlFor="m-code" required={!isEdit} error={errors.code}>
            <Input
              id="m-code"
              value={form.code}
              onChange={(e) => !isEdit && set("code", e.target.value.toUpperCase())}
              placeholder="WELCOME10"
              error={Boolean(errors.code)}
              disabled={isEdit}
              className={isEdit ? "bg-[#F7F5EC] font-mono font-bold tracking-wider" : ""}
            />
          </FormField>
          <FormField label="Status">
            <div className="flex items-center gap-2 mt-2">
              <Checkbox
                id="m-active"
                checked={form.isActive}
                onChange={(e) => set("isActive", e.target.checked)}
              />
              <label htmlFor="m-active" className="text-sm text-[#292D22] cursor-pointer select-none">
                Active
              </label>
            </div>
          </FormField>
          <FormField label="Description" htmlFor="m-desc" className="sm:col-span-2">
            <Textarea
              id="m-desc"
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Brief description..."
              rows={2}
            />
          </FormField>
        </div>

        <div className="border-t border-[#EAE6D8] pt-4">
          <p className="text-xs font-semibold text-[#292D22] mb-3">Discount Configuration</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Discount Type" htmlFor="m-type" required>
              <Select
                id="m-type"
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
                htmlFor="m-value"
                required
                error={errors.discountValue}
              >
                <Input
                  id="m-value"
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

            <FormField label="Minimum Order ($)" htmlFor="m-min">
              <Input
                id="m-min"
                type="number"
                min="0"
                step="0.01"
                value={form.minOrderAmount}
                onChange={(e) => set("minOrderAmount", e.target.value)}
                placeholder="0.00"
              />
            </FormField>

            {showMaxDiscount && (
              <FormField label="Maximum Discount ($)" htmlFor="m-maxd">
                <Input
                  id="m-maxd"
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
        </div>

        <div className="border-t border-[#EAE6D8] pt-4">
          <p className="text-xs font-semibold text-[#292D22] mb-3">Validity & Limits</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Start Date" htmlFor="m-start">
              <Input id="m-start" type="date" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} />
            </FormField>
            <FormField label="Expiry Date" htmlFor="m-expiry" error={errors.expiryDate}>
              <Input
                id="m-expiry"
                type="date"
                value={form.expiryDate}
                onChange={(e) => set("expiryDate", e.target.value)}
                error={Boolean(errors.expiryDate)}
              />
            </FormField>
            <FormField label="Total Usage Limit" htmlFor="m-ulimit" hint="Leave empty for unlimited">
              <Input
                id="m-ulimit"
                type="number"
                min="1"
                step="1"
                value={form.usageLimit}
                onChange={(e) => set("usageLimit", e.target.value)}
                placeholder="Unlimited"
              />
            </FormField>
            <FormField label="Per-Customer Limit" htmlFor="m-plimit" hint="Leave empty for unlimited">
              <Input
                id="m-plimit"
                type="number"
                min="1"
                step="1"
                value={form.perUserLimit}
                onChange={(e) => set("perUserLimit", e.target.value)}
                placeholder="Unlimited"
              />
            </FormField>
            <FormField label="Categories" htmlFor="m-cats" hint="Comma-separated. Empty = all categories." className="sm:col-span-2">
              <Input
                id="m-cats"
                value={form.applicableCategories}
                onChange={(e) => set("applicableCategories", e.target.value)}
                placeholder="Shirts, Pants, Accessories"
              />
            </FormField>
            <div className="sm:col-span-2 flex flex-wrap gap-x-6 gap-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="m-firstorder"
                  checked={form.firstOrderOnly}
                  onChange={(e) => set("firstOrderOnly", e.target.checked)}
                />
                <label htmlFor="m-firstorder" className="text-sm text-[#292D22] cursor-pointer select-none">
                  First order only
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="m-public"
                  checked={form.isPublic}
                  onChange={(e) => set("isPublic", e.target.checked)}
                />
                <label htmlFor="m-public" className="text-sm text-[#292D22] cursor-pointer select-none">
                  Show on storefront
                  <span className="ml-1 text-[11px] text-[#77796D]">(product cards &amp; offers)</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {submitError && <Alert variant="error">{submitError}</Alert>}

        <div className="flex gap-3 pt-1">
          <Button type="submit" loading={submitting} className="flex-1 sm:flex-none">
            {isEdit ? "Save Changes" : "Create Coupon"}
          </Button>
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
        </div>
      </form>
    </Modal>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function AdminCouponsClient() {
  const { authFetch, hasPermission } = useAuth();

  const [coupons, setCoupons] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("");
  const [discountType, setDiscountType] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [viewCouponId, setViewCouponId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(null);
  const requestSequenceRef = useRef(0);
  const requestControllerRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const nextSearch = search.trim();
      if (nextSearch !== debouncedSearch) {
        setDebouncedSearch(nextSearch);
        setPage(1);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [debouncedSearch, search]);

  const fetchCoupons = useCallback(async () => {
    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    const requestSequence = ++requestSequenceRef.current;
    setLoading(true);
    setLoadError("");
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
        search: debouncedSearch,
        status,
        discountType,
        sort,
      });
      const res = await authFetch(`/api/coupons?${params}`, {
        signal: controller.signal,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not load coupons");
      }
      if (requestSequence !== requestSequenceRef.current) return;

      const nextPagination = data.pagination || {
        page: 1,
        pages: 1,
        total: 0,
      };
      setCoupons(data.coupons || []);
      setPagination(nextPagination);
      setPage((currentPage) =>
        Math.min(currentPage, Math.max(1, nextPagination.pages || 1)),
      );
    } catch (error) {
      if (controller.signal.aborted || requestSequence !== requestSequenceRef.current) {
        return;
      }
      setLoadError(error.message || "Could not load coupons");
    } finally {
      if (requestSequence === requestSequenceRef.current) {
        setLoading(false);
      }
    }
  }, [authFetch, page, debouncedSearch, status, discountType, sort]);

  useEffect(() => {
    fetchCoupons();
    return () => {
      requestSequenceRef.current += 1;
      requestControllerRef.current?.abort();
    };
  }, [fetchCoupons]);

  const handleToggleActive = async (coupon) => {
    setActionLoading(coupon._id);
    try {
      const res = await authFetch(`/api/coupons/${coupon._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !coupon.isActive }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.coupon) {
        throw new Error(data.error || "Could not update coupon status");
      }
      await fetchCoupons();
      return data.coupon;
    } catch (error) {
      setLoadError(error.message || "Could not update coupon status");
      return null;
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const res = await authFetch(`/api/coupons/${deleteTarget._id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not delete coupon");
      }
      setDeleteTarget(null);
      await fetchCoupons();
    } catch (error) {
      setLoadError(error.message || "Could not delete coupon");
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleCouponSaved = () => {
    setShowCreateModal(false);
    setEditingCoupon(null);
    void fetchCoupons();
  };

  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setStatus("");
    setDiscountType("");
    setSort("newest");
    setPage(1);
  };

  const hasActiveFilters =
    Boolean(search || status || discountType) || sort !== "newest";

  const canEdit = hasPermission("coupons.edit");
  const canDelete = hasPermission("coupons.delete");
  const canCreate = hasPermission("coupons.create");

  return (
    <div className="space-y-6">
      <PageHeader
        variant="admin"
        title="Coupon Management"
        subtitle={`${pagination.total} coupon${pagination.total !== 1 ? "s" : ""} total`}
        actions={
          canCreate && (
            <Button
              type="button"
              onClick={() => setShowCreateModal(true)}
              leftIcon={<Plus className="h-4 w-4" />}
              className="shadow-sm"
            >
              New Coupon
            </Button>
          )
        }
      />

      <CouponSectionTabs />

      {/* Filters bar */}
      <Card padding="sm" className="border border-[#EAE6D8] shadow-2xs">
        <div className="grid grid-cols-1 items-center gap-2.5 sm:grid-cols-2 xl:grid-cols-[minmax(240px,1fr)_repeat(3,minmax(145px,175px))_auto_auto]">
          <div className="relative min-w-0">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#858E69]" />
            <input
              type="text"
              placeholder="Search by code or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search coupons by code or description"
              aria-busy={loading || search.trim() !== debouncedSearch}
              className="h-9 w-full rounded-xl border border-[#EAE6D8] bg-white pl-9 pr-9 text-xs text-[#292D22] outline-none transition-all placeholder:text-stone-400 focus:border-[#606B45] focus:ring-2 focus:ring-[#606B45]/10"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDebouncedSearch("");
                  setPage(1);
                }}
                aria-label="Clear coupon search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-stone-400 transition-colors hover:bg-[#F7F5EC] hover:text-stone-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <FilterSelect
            value={status}
            onValueChange={(v) => { setStatus(v); setPage(1); }}
            options={STATUS_OPTIONS}
            ariaLabel="Filter coupons by status"
            className="min-w-0"
          />
          <FilterSelect
            value={discountType}
            onValueChange={(v) => { setDiscountType(v); setPage(1); }}
            options={TYPE_OPTIONS}
            ariaLabel="Filter coupons by type"
            className="min-w-0"
          />
          <FilterSelect
            value={sort}
            onValueChange={(v) => { setSort(v); setPage(1); }}
            options={SORT_OPTIONS}
            ariaLabel="Sort coupons"
            className="min-w-0"
          />

          <div className="flex gap-2 sm:col-span-2 xl:col-span-2 xl:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void fetchCoupons()}
              disabled={loading}
              leftIcon={
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
              }
              className="flex-1 sm:flex-none"
            >
              Refresh
            </Button>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                leftIcon={<X className="h-3.5 w-3.5" />}
                className="flex-1 sm:flex-none"
              >
                Clear all
              </Button>
            )}
          </div>
        </div>

        {/* Active filter chips */}
        {hasActiveFilters && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#EAE6D8] pt-3">
            {search && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#DDE2D0] bg-[#F4F6EE] px-2.5 py-1 text-[11px] font-medium text-[#414B30]">
                Search: <span className="max-w-40 truncate">{search}</span>
                <button type="button" onClick={() => { setSearch(""); setDebouncedSearch(""); setPage(1); }} aria-label="Clear coupon search filter" className="rounded-full p-0.5 hover:bg-white hover:text-red-600">
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {status && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#DDE2D0] bg-[#F4F6EE] px-2.5 py-1 text-[11px] font-medium capitalize text-[#414B30]">
                Status: {status}
                <button type="button" onClick={() => { setStatus(""); setPage(1); }} aria-label="Clear coupon status filter" className="rounded-full p-0.5 hover:bg-white hover:text-red-600">
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {discountType && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#DDE2D0] bg-[#F4F6EE] px-2.5 py-1 text-[11px] font-medium text-[#414B30]">
                Type: {couponTypeLabel(discountType)}
                <button type="button" onClick={() => { setDiscountType(""); setPage(1); }} aria-label="Clear coupon type filter" className="rounded-full p-0.5 hover:bg-white hover:text-red-600">
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
            {sort !== "newest" && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#DDE2D0] bg-[#F4F6EE] px-2.5 py-1 text-[11px] font-medium text-[#414B30]">
                Sort: {SORT_OPTIONS.find((option) => option.value === sort)?.label}
                <button type="button" onClick={() => { setSort("newest"); setPage(1); }} aria-label="Clear coupon sort" className="rounded-full p-0.5 hover:bg-white hover:text-red-600">
                  <X className="h-3 w-3" />
                </button>
              </span>
            )}
          </div>
        )}
      </Card>

      {loadError && (
        <Alert variant="error">
          {loadError}
          <Button type="button" variant="outline" size="xs" onClick={() => void fetchCoupons()} className="ml-2">
            Try again
          </Button>
        </Alert>
      )}

      {/* Coupon list */}
      <Card padding="none" className="overflow-hidden border border-[#EAE6D8] shadow-2xs">
        <div className="hidden md:block">
          <Table className="min-w-[900px]">
            <TableHeader>
              <TableRow interactive={false}>
                <TableHead>Coupon Code</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Discount</TableHead>
                <TableHead>Minimum Order</TableHead>
                <TableHead>Usage</TableHead>
                <TableHead>Expiry</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 6 }).map((_, row) => (
                  <TableRow key={row}>
                    {Array.from({ length: 8 }).map((_, column) => (
                      <TableCell key={column}>
                        <Skeleton className="h-4 w-full" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : coupons.length === 0 ? (
                <TableRow interactive={false}>
                  <TableCell colSpan={8}>
                    <div className="flex flex-col items-center justify-center py-14 text-center">
                      <Tag className="mb-3 h-9 w-9 text-[#858E69]/40" />
                      <p className="text-sm font-semibold text-[#292D22]">
                        No coupons found
                      </p>
                      <p className="mt-1 text-xs text-stone-500">
                        {hasActiveFilters
                          ? "Try adjusting your search or filters."
                          : "Create your first coupon to get started."}
                      </p>
                      {hasActiveFilters ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="mt-4"
                          onClick={clearFilters}
                        >
                          Clear filters
                        </Button>
                      ) : (
                        canCreate && (
                          <Button
                            type="button"
                            size="sm"
                            className="mt-4"
                            onClick={() => setShowCreateModal(true)}
                            leftIcon={<Plus className="h-3.5 w-3.5" />}
                          >
                            Create Coupon
                          </Button>
                        )
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                coupons.map((coupon) => {
                  const usage =
                    coupon.usageLimit == null
                      ? null
                      : Math.min(
                          100,
                          (Number(coupon.usedCount || 0) /
                            Number(coupon.usageLimit || 1)) *
                            100,
                        );
                  return (
                    <TableRow key={coupon._id}>
                      <TableCell>
                        <span className="inline-flex rounded-lg border border-[#EAE6D8] bg-[#F7F5EC] px-2.5 py-1 font-mono text-xs font-bold tracking-wide text-[#292D22]">
                          {coupon.code}
                        </span>
                        {coupon.description && (
                          <p className="mt-1 max-w-48 truncate text-[11px] text-stone-500">
                            {coupon.description}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            coupon.discountType === "percentage"
                              ? "info"
                              : coupon.discountType === "free_shipping"
                                ? "success"
                                : coupon.discountType === "first_order"
                                  ? "warning"
                                  : "subtle"
                          }
                          size="sm"
                        >
                          {couponTypeLabel(coupon.discountType)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm font-semibold text-[#606B45]">
                          {discountLabel(coupon)}
                        </span>
                        {coupon.maxDiscount != null && (
                          <p className="mt-0.5 text-[11px] text-stone-500">
                            Max ${Number(coupon.maxDiscount).toFixed(2)}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-stone-600">
                        {Number(coupon.minOrderAmount || 0) > 0
                          ? `$${Number(coupon.minOrderAmount).toFixed(2)}`
                          : "—"}
                      </TableCell>
                      <TableCell className="min-w-32">
                        <p className="text-sm font-semibold text-[#292D22]">
                          {coupon.usedCount || 0}
                          {coupon.usageLimit != null
                            ? ` / ${coupon.usageLimit}`
                            : " / Unlimited"}
                        </p>
                        {usage != null && (
                          <div
                            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#EAE6D8]"
                            role="progressbar"
                            aria-label={`${coupon.code} usage`}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(usage)}
                          >
                            <div
                              className="h-full rounded-full bg-[#606B45]"
                              style={{ width: `${usage}%` }}
                            />
                          </div>
                        )}
                        {coupon.reservedCount > 0 && (
                          <p className="mt-1 text-[10px] text-amber-700">
                            {coupon.reservedCount} reserved
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-stone-600">
                        {coupon.expiryDate
                          ? formatCouponDate(coupon.expiryDate)
                          : "No expiry"}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1.5">
                          {statusBadge(coupon)}
                          <Badge
                            variant={coupon.isPublic ? "success" : "neutral"}
                            size="xs"
                          >
                            {coupon.isPublic ? "Public" : "Private"}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end">
                          <CouponActions
                            coupon={coupon}
                            canEdit={canEdit}
                            canDelete={canDelete}
                            actionLoading={actionLoading}
                            onView={(item) => setViewCouponId(item._id)}
                            onEdit={setEditingCoupon}
                            onToggleActive={(item) => void handleToggleActive(item)}
                            onDelete={setDeleteTarget}
                          />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>

        <div className="divide-y divide-[#EAE6D8] md:hidden">
          {loading ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-32 w-full" />
              ))}
            </div>
          ) : coupons.length === 0 ? (
            <div className="px-5 py-12 text-center">
              <Tag className="mx-auto mb-3 h-9 w-9 text-[#858E69]/40" />
              <p className="text-sm font-semibold text-[#292D22]">
                No coupons found
              </p>
              <p className="mt-1 text-xs text-stone-500">
                {hasActiveFilters
                  ? "Try adjusting your search or filters."
                  : "Create your first coupon to get started."}
              </p>
              {hasActiveFilters ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-4"
                  onClick={clearFilters}
                >
                  Clear filters
                </Button>
              ) : (
                canCreate && (
                  <Button
                    type="button"
                    size="sm"
                    className="mt-4"
                    onClick={() => setShowCreateModal(true)}
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                  >
                    Create Coupon
                  </Button>
                )
              )}
            </div>
          ) : (
            coupons.map((coupon) => (
              <article key={coupon._id} className="space-y-4 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="inline-flex max-w-full rounded-lg border border-[#EAE6D8] bg-[#F7F5EC] px-2.5 py-1 font-mono text-sm font-bold tracking-wide text-[#292D22]">
                      {coupon.code}
                    </span>
                    {coupon.description && (
                      <p className="mt-1.5 line-clamp-2 text-xs text-stone-500">
                        {coupon.description}
                      </p>
                    )}
                  </div>
                  {statusBadge(coupon)}
                </div>
                <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#F7F5EC]/80 p-3">
                  <CouponDetailField label="Type">
                    {couponTypeLabel(coupon.discountType)}
                  </CouponDetailField>
                  <CouponDetailField label="Discount">
                    <span className="text-[#606B45]">{discountLabel(coupon)}</span>
                    {coupon.maxDiscount != null && (
                      <span className="mt-0.5 block text-[10px] font-normal text-stone-500">
                        Max ${Number(coupon.maxDiscount).toFixed(2)}
                      </span>
                    )}
                  </CouponDetailField>
                  <CouponDetailField label="Minimum order">
                    {Number(coupon.minOrderAmount || 0) > 0
                      ? `$${Number(coupon.minOrderAmount).toFixed(2)}`
                      : "None"}
                  </CouponDetailField>
                  <CouponDetailField label="Expiry">
                    {coupon.expiryDate
                      ? formatCouponDate(coupon.expiryDate)
                      : "No expiry"}
                  </CouponDetailField>
                  <CouponDetailField label="Usage">
                    {coupon.usedCount || 0}
                    {coupon.usageLimit != null
                      ? ` / ${coupon.usageLimit}`
                      : " / Unlimited"}
                    {coupon.reservedCount > 0 && (
                      <span className="mt-0.5 block text-[10px] font-normal text-amber-700">
                        {coupon.reservedCount} reserved
                      </span>
                    )}
                  </CouponDetailField>
                  <CouponDetailField label="Visibility">
                    {coupon.isPublic ? "Public" : "Private"}
                  </CouponDetailField>
                </div>
                {coupon.usageLimit != null && (
                  <div
                    className="h-1.5 overflow-hidden rounded-full bg-[#EAE6D8]"
                    role="progressbar"
                    aria-label={`${coupon.code} usage`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(
                      Math.min(
                        100,
                        (Number(coupon.usedCount || 0) /
                          Number(coupon.usageLimit || 1)) *
                          100,
                      ),
                    )}
                  >
                    <div
                      className="h-full rounded-full bg-[#606B45]"
                      style={{
                        width: `${Math.min(
                          100,
                          (Number(coupon.usedCount || 0) /
                            Number(coupon.usageLimit || 1)) *
                            100,
                        )}%`,
                      }}
                    />
                  </div>
                )}
                <div className="flex justify-end border-t border-[#F0EEE5] pt-3">
                  <CouponActions
                    coupon={coupon}
                    canEdit={canEdit}
                    canDelete={canDelete}
                    actionLoading={actionLoading}
                    onView={(item) => setViewCouponId(item._id)}
                    onEdit={setEditingCoupon}
                    onToggleActive={(item) => void handleToggleActive(item)}
                    onDelete={setDeleteTarget}
                  />
                </div>
              </article>
            ))
          )}
        </div>

        {pagination.pages > 1 && (
          <Pagination
            page={page}
            totalPages={pagination.pages}
            totalItems={pagination.total}
            pageSize={pagination.limit || 20}
            itemLabel="coupons"
            onPageChange={setPage}
            disabled={loading}
          />
        )}
      </Card>

      {/* Create / Edit Coupon Modal */}
      <CouponFormModal
        isOpen={showCreateModal || Boolean(editingCoupon)}
        onClose={() => {
          setShowCreateModal(false);
          setEditingCoupon(null);
        }}
        onSaved={handleCouponSaved}
        editCoupon={editingCoupon}
      />

      <CouponDetailsModal
        isOpen={Boolean(viewCouponId)}
        couponId={viewCouponId}
        onClose={() => setViewCouponId(null)}
        onEdit={(coupon) => {
          setViewCouponId(null);
          setEditingCoupon(coupon);
        }}
        onToggleActive={handleToggleActive}
        canEdit={canEdit}
        actionLoading={actionLoading}
      />

      {/* Delete Confirm Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Coupon"
        description={`Delete "${deleteTarget?.code}"? Coupons with existing redemptions will be deactivated instead of permanently deleted.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
        isLoading={deleteLoading}
      />
    </div>
  );
}
