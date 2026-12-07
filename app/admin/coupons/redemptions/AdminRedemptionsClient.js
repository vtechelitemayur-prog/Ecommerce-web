"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { Search, X, RefreshCw } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import {
  Badge, Card, FilterSelect, Pagination,
  Table, TableHeader, TableBody, TableRow, TableHead, TableCell, Skeleton,
} from "@/components/ui";
import { PageHeader } from "@/components/layout";
import CouponSectionTabs from "@/components/admin/coupons/CouponSectionTabs";

const STATUS_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "redeemed", label: "Redeemed" },
  { value: "reserved", label: "Reserved" },
  { value: "released", label: "Released" },
];

function statusBadge(status) {
  const map = { redeemed: "olive", reserved: "warning", released: "subtle" };
  return <Badge variant={map[status] || "subtle"} size="sm" className="capitalize">{status}</Badge>;
}

export default function AdminRedemptionsClient() {
  const { authFetch } = useAuth();

  const [redemptions, setRedemptions] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [couponCode, setCouponCode] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const fetchRedemptions = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 20, couponCode, status });
      const res = await authFetch(`/api/coupons/redemptions?${params}`);
      const data = await res.json();
      if (data.success) {
        setRedemptions(data.redemptions || []);
        setPagination(data.pagination || { page: 1, pages: 1, total: 0 });
      }
    } catch {
      // handled by empty state
    } finally {
      setLoading(false);
    }
  }, [authFetch, page, couponCode, status]);

  useEffect(() => { fetchRedemptions(); }, [fetchRedemptions]);

  return (
    <div className="space-y-6">
      <PageHeader
        variant="admin"
        title="Redemption History"
        subtitle={`${pagination.total} redemption${pagination.total !== 1 ? "s" : ""} total`}
      />

      <CouponSectionTabs />

      {/* Filters */}
      <Card padding="sm">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-stone-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Filter by coupon code..."
              value={couponCode}
              onChange={(e) => { setCouponCode(e.target.value.toUpperCase()); setPage(1); }}
              className="w-full h-9 pl-8 pr-8 text-xs rounded-xl border border-[#EAE6D8] bg-white text-[#292D22] placeholder:text-stone-400 outline-none focus:border-[#606B45] focus:ring-2 focus:ring-[#606B45]/10 transition-all font-mono"
            />
            {couponCode && (
              <button
                type="button"
                onClick={() => { setCouponCode(""); setPage(1); }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <FilterSelect
            value={status}
            onValueChange={(v) => { setStatus(v); setPage(1); }}
            options={STATUS_OPTIONS}
          />
          <button
            type="button"
            onClick={fetchRedemptions}
            className="h-9 px-3 rounded-xl border border-[#EAE6D8] bg-white text-xs font-medium text-[#77796D] hover:text-[#292D22] hover:border-[#858E69] flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>
      </Card>

      {/* Table */}
      <Card padding="none" className="border border-[#EAE6D8] overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Coupon</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Order</TableHead>
              <TableHead>Discount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Reserved At</TableHead>
              <TableHead>Redeemed At</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 8 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 7 }).map((_, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : redemptions.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <div className="flex flex-col items-center justify-center py-14 text-stone-400">
                    <p className="text-sm font-medium text-stone-500">No redemptions found</p>
                    <p className="text-xs mt-1">Redemptions will appear here once customers use coupons</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              redemptions.map((r) => (
                <TableRow key={r._id} className="hover:bg-[#F7F5EC]/50 transition-colors">
                  <TableCell>
                    <span className="font-mono font-bold text-sm text-[#292D22]">{r.couponCode}</span>
                  </TableCell>
                  <TableCell>
                    {r.customerId ? (
                      <div>
                        <p className="text-xs font-medium text-[#292D22]">{r.customerId.name || "—"}</p>
                        <p className="text-[11px] text-stone-400">{r.customerId.email || ""}</p>
                      </div>
                    ) : (
                      <span className="text-xs text-stone-400 italic">
                        {r.guestIdentifier ? `Guest (${r.guestIdentifier})` : "Guest"}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {r.orderId ? (
                      <Link
                        href={`/admin/orders/${r.orderId._id || r.orderId}`}
                        className="text-xs font-mono text-[#606B45] hover:underline"
                      >
                        {r.orderId.orderNumber || String(r.orderId).slice(-8)}
                      </Link>
                    ) : "—"}
                  </TableCell>
                  <TableCell>
                    <span className="text-sm font-semibold text-[#606B45]">
                      ${Number(r.discountAmount).toFixed(2)}
                    </span>
                    {r.shippingDiscount > 0 && (
                      <p className="text-[11px] text-stone-400">+${r.shippingDiscount} shipping</p>
                    )}
                  </TableCell>
                  <TableCell>{statusBadge(r.status)}</TableCell>
                  <TableCell className="text-xs text-stone-500">
                    {r.reservedAt ? new Date(r.reservedAt).toLocaleString() : "—"}
                  </TableCell>
                  <TableCell className="text-xs text-stone-500">
                    {r.redeemedAt ? new Date(r.redeemedAt).toLocaleString() : "—"}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>

        {pagination.pages > 1 && (
          <div className="px-4 py-3 border-t border-[#EAE6D8] flex items-center justify-between">
            <p className="text-xs text-stone-400">
              {pagination.total} total redemptions
            </p>
            <Pagination
              page={pagination.page}
              totalPages={pagination.pages}
              totalItems={pagination.total}
              pageSize={pagination.limit || 20}
              itemLabel="redemptions"
              onPageChange={setPage}
            />
          </div>
        )}
      </Card>
    </div>
  );
}
