"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pencil, RefreshCw, ShoppingCart, Users } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { formatOrderDate } from "@/lib/order-status";
import CustomerCartModal from "@/components/admin/customers/CustomerCartModal";
import {
  Alert,
  Avatar,
  Button,
  Card,
  FormField,
  Input,
  Modal,
  Pagination,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { EmptyState, ErrorState } from "@/components/feedback";
import { FormActions, SearchInput } from "@/components/forms";

export default function AdminCustomersClient() {
  const { authFetch, hasPermission } = useAuth();
  const { showToast } = useCart();
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [form, setForm] = useState({ name: "" });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const requestSeqRef = useRef(0);
  const requestControllerRef = useRef(null);
  const [cartCustomer, setCartCustomer] = useState(null);
  const [cart, setCart] = useState(null);
  const [cartLoading, setCartLoading] = useState(false);
  const [cartError, setCartError] = useState("");
  const [cartBusy, setCartBusy] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      const nextSearch = search.trim();
      if (nextSearch === debouncedSearch) return;
      requestSeqRef.current += 1;
      setDebouncedSearch(nextSearch);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [debouncedSearch, search]);

  const handleSearchClear = () => {
    if (debouncedSearch || page !== 1) {
      requestSeqRef.current += 1;
    }
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  };

  const loadCustomers = useCallback(async () => {
    requestControllerRef.current?.abort();
    const controller = new AbortController();
    requestControllerRef.current = controller;
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        search: debouncedSearch,
        page: String(page),
        limit: "20",
      });
      const response = await authFetch(`/api/admin/customers?${params}`, {
        signal: controller.signal,
      });
      const data = await response.json();
      if (seq !== requestSeqRef.current) return;
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not load customers");
      }
      setCustomers(data.customers || []);
      const nextPagination = data.pagination || { total: 0, totalPages: 1 };
      const nextTotalPages = Math.max(1, nextPagination.totalPages || 1);
      setPagination({ ...nextPagination, totalPages: nextTotalPages });
      setPage((current) => Math.min(current, nextTotalPages));
    } catch (loadError) {
      if (controller.signal.aborted || seq !== requestSeqRef.current) return;
      const message = loadError.message || "Could not load customers";
      setError(message);
      showToast(message, "error", "Error");
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [authFetch, debouncedSearch, page, showToast]);

  useEffect(() => {
    loadCustomers();
    return () => {
      requestSeqRef.current += 1;
      requestControllerRef.current?.abort();
    };
  }, [loadCustomers]);

  const openEdit = (customer) => {
    setEditingCustomer(customer);
    setForm({ name: customer.name });
    setSaveError("");
  };

  const closeEdit = () => {
    if (saving) return;
    setEditingCustomer(null);
    setSaveError("");
  };

  const save = async (event) => {
    event.preventDefault();
    if (!editingCustomer || saving) return;
    setSaveError("");
    setSaving(true);
    try {
      const response = await authFetch(
        `/api/admin/customers/${editingCustomer.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: form.name.trim(),
          }),
        },
      );
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not update customer");
      }
      if (data.customer) {
        setCustomers((current) =>
          current.map((customer) =>
            customer.id === data.customer.id ? data.customer : customer,
          ),
        );
      }
      showToast("Customer updated", "success");
      setEditingCustomer(null);
      await loadCustomers();
    } catch (saveError) {
      const message = saveError.message || "Could not update customer";
      setSaveError(message);
      showToast(message, "error", "Error");
    } finally {
      setSaving(false);
    }
  };

  const canEdit = hasPermission("customers.edit");

  const loadCart = useCallback(
    async (customerId) => {
      setCartLoading(true);
      setCartError("");
      try {
        const response = await authFetch(
          `/api/admin/customers/${customerId}/cart`,
        );
        const data = await response.json();
        if (!response.ok || !data.success) {
          throw new Error(data.error || "Could not load cart");
        }
        setCart(data.cart || { items: [], totalValue: 0, updatedAt: null });
      } catch (loadError) {
        setCartError(loadError.message || "Could not load cart");
      } finally {
        setCartLoading(false);
      }
    },
    [authFetch],
  );

  const openCart = (customer) => {
    setCartCustomer(customer);
    setCart(null);
    setCartError("");
    loadCart(customer.id);
  };

  const closeCart = () => {
    if (cartBusy) return;
    setCartCustomer(null);
    setCart(null);
    setCartError("");
  };

  const removeCartItem = async (item) => {
    if (!cartCustomer || cartBusy) return;
    setCartBusy(true);
    try {
      const response = await authFetch(
        `/api/admin/customers/${cartCustomer.id}/cart?itemId=${encodeURIComponent(item.cartItemId)}`,
        { method: "DELETE" },
      );
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not remove product");
      }
      setCart(data.cart || { items: [], totalValue: 0, updatedAt: null });
      showToast("Product removed from cart", "success");
    } catch (actionError) {
      showToast(actionError.message || "Could not remove product", "error", "Error");
    } finally {
      setCartBusy(false);
    }
  };

  const clearCustomerCart = async () => {
    if (!cartCustomer || cartBusy) return;
    setCartBusy(true);
    try {
      const response = await authFetch(
        `/api/admin/customers/${cartCustomer.id}/cart`,
        { method: "DELETE" },
      );
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not clear cart");
      }
      setCart(data.cart || { items: [], totalValue: 0, updatedAt: null });
      showToast("Cart cleared", "success");
    } catch (actionError) {
      showToast(actionError.message || "Could not clear cart", "error", "Error");
    } finally {
      setCartBusy(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          size="sm"
          value={search}
          loading={
            Boolean(search.trim()) &&
            (loading || search.trim() !== debouncedSearch)
          }
          onChange={(event) => setSearch(event.target.value)}
          onClear={handleSearchClear}
          placeholder="Search customers by name or email..."
          wrapperClassName="w-full sm:max-w-md"
        />
        <div className="flex items-center justify-between sm:justify-end gap-3">
          <span className="text-xs text-[#77796D]">
            {pagination.total || 0} registered customers
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadCustomers}
            disabled={loading}
            leftIcon={
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            }
          >
            Refresh
          </Button>
        </div>
      </div>

      {!canEdit && (
        <Alert variant="warning">
          Your role can view customer records, but editing customer names
          requires the <code>customers.edit</code> permission. Email addresses
          are read-only.
        </Alert>
      )}

      {error && customers.length === 0 && !loading ? (
        <ErrorState
          title="Could not load customers"
          description={error}
          action={
            <Button type="button" variant="outline" onClick={loadCustomers}>
              Try again
            </Button>
          }
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          {loading && customers.length === 0 ? (
            <div className="p-5 space-y-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full" />
              ))}
            </div>
          ) : customers.length === 0 ? (
            <EmptyState
              bordered={false}
              icon={<Users className="w-6 h-6" />}
              title="No customers found"
              description={
                debouncedSearch
                  ? "No customer matches that search query."
                  : "Registered customer accounts will appear here."
              }
              action={
                debouncedSearch ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleSearchClear}
                  >
                    Clear search
                  </Button>
                ) : null
              }
            />
          ) : (
            <>
              {/* Desktop Table */}
              <div
                className={`hidden md:block transition-opacity duration-150 ${
                  loading ? "opacity-60 pointer-events-none" : ""
                }`}
              >
                <Table>
                  <TableHeader>
                    <TableRow interactive={false}>
                      <TableHead>Customer</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Joined</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customers.map((customer) => (
                      <TableRow key={customer.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <Avatar name={customer.name} size="sm" tone="subtle" />
                            <span className="font-semibold text-[#292D22] text-xs sm:text-sm">
                              {customer.name}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell className="text-[#77796D] text-xs sm:text-sm">
                          {customer.email}
                        </TableCell>
                        <TableCell className="text-xs text-stone-500">
                          {formatOrderDate(customer.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              leftIcon={<ShoppingCart className="w-3 h-3" />}
                              onClick={() => openCart(customer)}
                            >
                              View Cart
                            </Button>
                            {canEdit && (
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                leftIcon={<Pencil className="w-3 h-3" />}
                                onClick={() => openEdit(customer)}
                              >
                                Edit
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Mobile Cards */}
              <div
                className={`md:hidden divide-y divide-[#EAE6D8] transition-opacity duration-150 ${
                  loading ? "opacity-60 pointer-events-none" : ""
                }`}
              >
                {customers.map((customer) => (
                  <div
                    key={customer.id}
                    className="p-4 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={customer.name} size="sm" tone="subtle" />
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[#292D22] truncate">
                          {customer.name}
                        </p>
                        <p className="text-xs text-[#77796D] truncate">
                          {customer.email}
                        </p>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          Joined {formatOrderDate(customer.createdAt)}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        leftIcon={<ShoppingCart className="w-3 h-3" />}
                        onClick={() => openCart(customer)}
                      >
                        View Cart
                      </Button>
                      {canEdit && (
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          leftIcon={<Pencil className="w-3 h-3" />}
                          onClick={() => openEdit(customer)}
                        >
                          Edit
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <Pagination
                page={page}
                totalPages={pagination.totalPages || 1}
                totalItems={pagination.total || 0}
                pageSize={20}
                itemLabel="customers"
                onPageChange={setPage}
                disabled={loading}
              />
            </>
          )}
        </Card>
      )}

      <Modal
        isOpen={Boolean(editingCustomer)}
        onClose={closeEdit}
        title="Edit customer details"
        description="Update the customer name. Email addresses are read-only."
        size="sm"
        closeOnBackdrop={!saving}
      >
        <form onSubmit={save} className="space-y-4">
          {saveError && <Alert variant="error">{saveError}</Alert>}
          <FormField label="Full Name" htmlFor="customer-edit-name" required>
            <Input
              id="customer-edit-name"
              required
              minLength={2}
              maxLength={60}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </FormField>

          <FormActions
            onCancel={closeEdit}
            cancelLabel="Cancel"
            submitLabel="Save changes"
            isSubmitting={saving}
          />
        </form>
      </Modal>

      <CustomerCartModal
        isOpen={Boolean(cartCustomer)}
        customer={cartCustomer}
        cart={cart}
        loading={cartLoading}
        error={cartError}
        canEdit={canEdit}
        busy={cartBusy}
        onClose={closeCart}
        onRetry={() => cartCustomer && loadCart(cartCustomer.id)}
        onRemoveItem={removeCartItem}
        onClearCart={clearCustomerCart}
      />
    </section>
  );
}
