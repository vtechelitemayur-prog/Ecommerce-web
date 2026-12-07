"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BarChart2,
  CheckCircle2,
  MessageSquare,
  Package,
  RefreshCw,
  ShieldCheck,
  Star,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  Alert,
  Badge,
  Button,
  Card,
  FilterSelect,
  Progress,
  Skeleton,
} from "@/components/ui";
import StarRating from "@/components/reviews/StarRating";
import ReviewSectionTabs from "@/components/admin/reviews/ReviewSectionTabs";

const RANGE_OPTIONS = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
];

function formatDay(value) {
  const date = new Date(`${value}T12:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function MetricCard({ label, value, note, Icon }) {
  return (
    <Card padding="md" className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#77796D]">{label}</p>
        <p className="mt-2 text-2xl font-semibold tracking-tight text-[#292D22] font-heading">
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

function ProductLeaderboardCard({ title, subtitle, items = [], emptyText }) {
  return (
    <Card padding="md">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-[#292D22] font-heading">
          {title}
        </h3>
        <p className="mt-0.5 text-xs text-[#77796D]">{subtitle}</p>
      </div>

      {items.length > 0 ? (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <Link
              key={item.id}
              href={`/products/${item.slug || item.id}`}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#EAE6D8] bg-[#FAF9F5] p-2.5 hover:border-[#606B45] transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-[11px] font-mono text-stone-400 w-5 shrink-0">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <div className="relative w-9 h-10 rounded-lg overflow-hidden bg-[#EAE6D8] shrink-0">
                  {item.image ? (
                    <Image
                      src={item.image}
                      alt={item.name}
                      fill
                      sizes="36px"
                      className="object-cover"
                      unoptimized
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#858E69]">
                      <Package className="w-3.5 h-3.5" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#292D22]">
                    {item.name}
                  </p>
                  <p className="text-[11px] text-[#77796D]">
                    {item.reviewCount} approved review
                    {item.reviewCount === 1 ? "" : "s"}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <StarRating value={item.averageRating} size="xs" showValue />
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="flex h-36 items-center justify-center rounded-xl bg-[#F7F5EC]/70 text-center text-xs text-stone-500 px-4">
          {emptyText}
        </div>
      )}
    </Card>
  );
}

export default function AdminReviewAnalyticsClient() {
  const { authFetch, user, isLoading: authLoading } = useAuth();
  const authFetchRef = useRef(authFetch);
  authFetchRef.current = authFetch;
  const userId = user?.id || null;
  const [days, setDays] = useState("30");
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retryKey, setRetryKey] = useState(0);

  const loadAnalytics = useCallback(
    async (signal) => {
      if (authLoading || !userId) return;
      setLoading(true);
      setError("");
      try {
        const res = await authFetchRef.current(
          `/api/admin/reviews/analytics?days=${days}`,
          { signal },
        );
        const data = await res.json();
        if (!res.ok || !data.success || !data.analytics) {
          throw new Error(data.error || "Could not load review analytics");
        }
        setAnalytics(data.analytics);
      } catch (err) {
        if (!signal.aborted) {
          setError(err.message || "Could not load review analytics");
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [authLoading, days, userId],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAnalytics(controller.signal);
    return () => controller.abort();
  }, [loadAnalytics, retryKey]);

  const dailySeries = analytics?.range?.dailyActivity || [];
  const displayedDaily = dailySeries.slice(-14);
  const maxDailyCount = Math.max(
    1,
    ...displayedDaily.map((entry) => Number(entry.total) || 0),
  );

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-[#77796D]">
          Review submissions, moderation breakdown, and product rating leaderboards.
        </p>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <FilterSelect
            id="review-analytics-range"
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
            onClick={() => setRetryKey((k) => k + 1)}
            leftIcon={
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
            }
          >
            Refresh
          </Button>
        </div>
      </div>

      <ReviewSectionTabs />

      {error && (
        <Alert variant="error">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => setRetryKey((k) => k + 1)}
            >
              Try again
            </Button>
          </div>
        </Alert>
      )}

      {loading && !analytics ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-32 w-full" />
          ))}
        </div>
      ) : analytics ? (
        <div className={`space-y-6 transition-opacity duration-150 ${loading ? "opacity-60" : ""}`}>
          {/* Section 1: All-Time Summary */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#77796D]">
                All-Time Overview
              </h2>
              <Badge variant="neutral" size="xs">
                Cumulative totals
              </Badge>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard
                label="Total Reviews"
                value={analytics.allTime.totalReviews}
                note={`${analytics.allTime.approvedCount} approved · ${analytics.allTime.pendingCount} pending`}
                Icon={MessageSquare}
              />
              <MetricCard
                label="Average Rating"
                value={`${Number(analytics.allTime.averageRating || 0).toFixed(2)} ★`}
                note={`Across ${analytics.allTime.approvedCount} approved reviews`}
                Icon={Star}
              />
              <MetricCard
                label="Moderation Status"
                value={`${analytics.allTime.approvedCount} / ${analytics.allTime.rejectedCount}`}
                note={`Approved vs Rejected (${analytics.allTime.pendingCount} pending)`}
                Icon={CheckCircle2}
              />
              <MetricCard
                label="Verified vs Non-Verified"
                value={`${analytics.allTime.verifiedCount} / ${analytics.allTime.nonVerifiedCount}`}
                note="Delivered verified purchases vs non-verified"
                Icon={ShieldCheck}
              />
            </div>
          </div>

          {/* Section 2: Date-Range Analytics vs All-Time Distribution */}
          <div className="grid gap-5 xl:grid-cols-2">
            {/* Daily Review Activity (Date-Range) */}
            <Card padding="md" className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-[#292D22] font-heading">
                      Daily Review Activity
                    </h2>
                    <Badge variant="olive" size="xs">
                      Last {analytics.range.days} days
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-[#77796D]">
                    {analytics.range.totalReviews} submissions in window (Avg{" "}
                    {Number(analytics.range.averageRating || 0).toFixed(2)}★ ·{" "}
                    {analytics.range.verifiedCount} verified /{" "}
                    {analytics.range.nonVerifiedCount} non-verified)
                  </p>
                </div>

                <Badge variant="subtle" size="sm">
                  <BarChart2 className="w-3 h-3 mr-1 inline" />
                  {analytics.range.totalReviews} in range
                </Badge>
              </div>

              {analytics.range.totalReviews > 0 ? (
                <div
                  className="grid h-52 grid-flow-col auto-cols-fr items-end gap-2 overflow-x-auto border-b border-[#EAE6D8] pb-2"
                  aria-label="Daily review submission chart"
                >
                  {displayedDaily.map((entry) => {
                    const count = Number(entry.total) || 0;
                    const heightPct =
                      count === 0
                        ? 3
                        : Math.max(8, (count / maxDailyCount) * 100);
                    return (
                      <div
                        key={entry.date}
                        className="flex h-full min-w-6 flex-col items-center justify-end gap-2"
                        title={`${formatDay(entry.date)}: ${count} total (${entry.approved} approved, ${entry.pending} pending, ${entry.rejected} rejected)`}
                      >
                        <div
                          className={`w-full max-w-8 rounded-t-md transition-[height] duration-300 ${
                            count > 0 ? "bg-[#606B45]" : "bg-[#EAE6D8]"
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span className="whitespace-nowrap text-[9px] text-stone-500">
                          {formatDay(entry.date)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex h-52 items-center justify-center rounded-xl bg-[#F7F5EC]/70 text-center text-xs text-stone-500 px-4">
                  No reviews submitted during the last {analytics.range.days} days.
                </div>
              )}

              {/* Range Status Breakdown Pills */}
              <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                <Badge variant="success" size="xs">
                  Approved: {analytics.range.approvedCount}
                </Badge>
                <Badge variant="warning" size="xs">
                  Pending: {analytics.range.pendingCount}
                </Badge>
                <Badge variant="danger" size="xs">
                  Rejected: {analytics.range.rejectedCount}
                </Badge>
              </div>
            </Card>

            {/* All-Time Star Distribution & Moderation Breakdown */}
            <Card padding="md" className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#292D22] font-heading">
                    Approved Star Distribution
                  </h2>
                  <p className="mt-1 text-xs text-[#77796D]">
                    Breakdown across {analytics.allTime.approvedCount} published reviews (All-Time)
                  </p>
                </div>
                <Badge variant="neutral" size="xs">
                  All-Time
                </Badge>
              </div>

              <div className="space-y-3 pt-1">
                {analytics.allTime.ratingDistribution.map((row) => (
                  <div key={row.stars} className="flex items-center gap-3 text-xs">
                    <span className="w-10 font-semibold text-[#292D22] shrink-0">
                      {row.stars} ★
                    </span>
                    <Progress
                      value={row.percentage}
                      max={100}
                      label={`${row.stars} star rating distribution`}
                      className="flex-1 h-2.5"
                    />
                    <span className="w-20 text-right text-[#77796D] shrink-0">
                      {row.percentage}% ({row.count})
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#EAE6D8] grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#F7F5EC]/70 p-2.5">
                  <p className="text-[11px] text-[#77796D]">Approved</p>
                  <p className="text-base font-bold text-emerald-700">
                    {analytics.allTime.approvedCount}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F5EC]/70 p-2.5">
                  <p className="text-[11px] text-[#77796D]">Pending</p>
                  <p className="text-base font-bold text-amber-700">
                    {analytics.allTime.pendingCount}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F7F5EC]/70 p-2.5">
                  <p className="text-[11px] text-[#77796D]">Rejected</p>
                  <p className="text-base font-bold text-red-700">
                    {analytics.allTime.rejectedCount}
                  </p>
                </div>
              </div>
            </Card>
          </div>

          {/* Section 3: Product Leaderboards (All-Time Approved Reviews) */}
          <div className="grid gap-5 lg:grid-cols-3">
            <ProductLeaderboardCard
              title="Most-Reviewed Products"
              subtitle="Top products by approved review volume"
              items={analytics.leaderboards.mostReviewedProducts}
              emptyText="Approved reviews will populate top reviewed products."
            />
            <ProductLeaderboardCard
              title="Highest-Rated Products"
              subtitle="Top customer satisfaction averages"
              items={analytics.leaderboards.highestRatedProducts}
              emptyText="Approved reviews will rank highest-rated products."
            />
            <ProductLeaderboardCard
              title="Lowest-Rated Products"
              subtitle="Products needing quality or fit attention"
              items={analytics.leaderboards.lowestRatedProducts}
              emptyText="Approved reviews will surface lower-rated products."
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
