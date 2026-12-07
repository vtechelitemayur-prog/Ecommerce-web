"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BarChart2,
  CircleDollarSign,
  RefreshCw,
  Tag,
  Ticket,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  Alert,
  Badge,
  Button,
  Card,
  FilterSelect,
  Skeleton,
} from "@/components/ui";
import { PageHeader } from "@/components/layout";
import CouponSectionTabs from "@/components/admin/coupons/CouponSectionTabs";

const RANGE_OPTIONS = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

function formatCurrency(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

function formatDay(value) {
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function MetricCard({ label, value, note, Icon }) {
  return (
    <Card padding="md" className="flex items-start justify-between gap-4">
      <div>
        <p className="text-xs font-medium text-[#77796D]">{label}</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight text-[#292D22]">
          {value}
        </p>
        <p className="mt-1 text-[11px] text-stone-500">{note}</p>
      </div>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DDE2D0] bg-[#F4F6EE] text-[#606B45]">
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
    </Card>
  );
}

export default function AdminCouponAnalyticsClient() {
  const { authFetch } = useAuth();
  const [days, setDays] = useState("30");
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  const loadAnalytics = useCallback(
    async (signal) => {
      setLoading(true);
      setError("");
      try {
        const response = await authFetch(
          `/api/coupons/analytics?days=${days}`,
          { signal },
        );
        const data = await response.json();
        if (!response.ok || !data.success || !data.analytics) {
          throw new Error(data.error || "Could not load coupon analytics");
        }
        setAnalytics(data.analytics);
      } catch (loadError) {
        if (!signal.aborted) {
          setError(loadError.message || "Could not load coupon analytics");
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [authFetch, days],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAnalytics(controller.signal);
    return () => controller.abort();
  }, [loadAnalytics, retryKey]);

  const dailyUsage = (analytics?.usageOverTime || []).slice(-14);
  const maxDailyUsage = Math.max(
    1,
    ...dailyUsage.map((entry) => Number(entry.count) || 0),
  );

  return (
    <div className="space-y-5">
      <PageHeader
        variant="admin"
        title="Coupon Analytics"
        subtitle="Track coupon activity, redemptions, and discount performance."
        actions={
          <div className="flex w-full items-center gap-2 sm:w-auto">
            <FilterSelect
              value={days}
              onValueChange={setDays}
              options={RANGE_OPTIONS}
              ariaLabel="Analytics date range"
              className="min-w-36"
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => setRetryKey((current) => current + 1)}
              leftIcon={
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
                />
              }
            >
              Refresh
            </Button>
          </div>
        }
      />

      <CouponSectionTabs />

      {error && (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setRetryKey((current) => current + 1)}
            >
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {loading && !analytics ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-32 w-full" />
          ))}
        </div>
      ) : analytics ? (
        <>
          <div
            className={`grid gap-4 sm:grid-cols-2 xl:grid-cols-4 ${
              loading ? "opacity-60" : ""
            }`}
          >
            <MetricCard
              label="Total coupons"
              value={analytics.coupons.total}
              note={`${analytics.coupons.active} active`}
              Icon={Ticket}
            />
            <MetricCard
              label="Redemptions"
              value={analytics.redemptions.redeemed}
              note={`${analytics.redemptions.reserved} currently reserved`}
              Icon={BarChart2}
            />
            <MetricCard
              label="Discounts given"
              value={formatCurrency(analytics.redemptions.totalDiscount)}
              note="Across successful redemptions"
              Icon={CircleDollarSign}
            />
            <MetricCard
              label="Inactive / expired"
              value={
                Number(analytics.coupons.inactive || 0) +
                Number(analytics.coupons.expired || 0)
              }
              note={`${analytics.coupons.scheduled} scheduled`}
              Icon={Tag}
            />
          </div>

          <div className="grid gap-5 xl:grid-cols-2">
            <Card padding="md">
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-[#292D22]">
                    Redemption activity
                  </h2>
                  <p className="mt-1 text-xs text-[#77796D]">
                    Successful uses during the selected period
                  </p>
                </div>
                <Badge variant="subtle" size="sm">
                  {dailyUsage.reduce(
                    (total, entry) => total + (Number(entry.count) || 0),
                    0,
                  )}{" "}
                  redemptions
                </Badge>
              </div>
              {dailyUsage.length ? (
                <div
                  className="grid h-52 grid-flow-col auto-cols-fr items-end gap-2 overflow-x-auto border-b border-[#EAE6D8] pb-2"
                  aria-label="Daily redemption activity chart"
                >
                  {dailyUsage.map((entry) => {
                    const count = Number(entry.count) || 0;
                    const height = Math.max(
                      4,
                      (count / maxDailyUsage) * 100,
                    );
                    return (
                      <div
                        key={entry._id}
                        className="flex h-full min-w-5 flex-col items-center justify-end gap-2"
                        title={`${formatDay(entry._id)}: ${count} redemptions`}
                      >
                        <div
                          className="w-full max-w-8 rounded-t-md bg-[#606B45] transition-[height] duration-300"
                          style={{ height: `${height}%` }}
                        />
                        <span className="whitespace-nowrap text-[9px] text-stone-500">
                          {formatDay(entry._id)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex h-52 items-center justify-center rounded-xl bg-[#F7F5EC]/70 text-center text-xs text-stone-500">
                  No redemptions recorded in this period.
                </div>
              )}
            </Card>

            <Card padding="md">
              <div className="mb-5">
                <h2 className="text-sm font-semibold text-[#292D22]">
                  Top coupons
                </h2>
                <p className="mt-1 text-xs text-[#77796D]">
                  Most redeemed coupons across all time
                </p>
              </div>
              {analytics.topCoupons?.length ? (
                <div className="space-y-3">
                  {analytics.topCoupons.map((coupon, index) => {
                    const maximum = Math.max(
                      1,
                      ...analytics.topCoupons.map(
                        (item) => Number(item.count) || 0,
                      ),
                    );
                    const percent = Math.min(
                      100,
                      ((Number(coupon.count) || 0) / maximum) * 100,
                    );
                    return (
                      <div key={coupon._id} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="min-w-0 truncate font-mono font-semibold text-[#292D22]">
                            <span className="mr-2 font-sans text-stone-400">
                              {String(index + 1).padStart(2, "0")}
                            </span>
                            {coupon._id}
                          </span>
                          <span className="shrink-0 font-semibold text-[#414B30]">
                            {coupon.count}
                          </span>
                        </div>
                        <div className="h-1.5 overflow-hidden rounded-full bg-[#EAE6D8]">
                          <div
                            className="h-full rounded-full bg-[#858E69]"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex h-44 items-center justify-center rounded-xl bg-[#F7F5EC]/70 text-center text-xs text-stone-500">
                  Coupon performance will appear after the first redemption.
                </div>
              )}
            </Card>
          </div>

          <Card padding="md">
            <div className="mb-4">
              <h2 className="text-sm font-semibold text-[#292D22]">
                Discount by coupon
              </h2>
              <p className="mt-1 text-xs text-[#77796D]">
                Coupons generating the highest total discount
              </p>
            </div>
            {analytics.discountByCoupon?.length ? (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
                {analytics.discountByCoupon.map((coupon) => (
                  <div
                    key={coupon._id}
                    className="rounded-xl border border-[#EAE6D8] bg-[#FAF9F5] p-3"
                  >
                    <p className="truncate font-mono text-xs font-semibold text-[#414B30]">
                      {coupon._id}
                    </p>
                    <p className="mt-2 text-lg font-semibold text-[#292D22]">
                      {formatCurrency(coupon.totalDiscount)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      {coupon.count} redemptions
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-[#F7F5EC]/70 p-6 text-center text-xs text-stone-500">
                No discount activity to display yet.
              </p>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}
