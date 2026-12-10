"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Image from "next/image";
import {
  Plus,
  Edit,
  Trash2,
  RefreshCw,
  Tags,
  Upload,
  ImageIcon,
  CheckCircle2,
  EyeOff,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import {
  Badge,
  Button,
  Card,
  Checkbox,
  FilterSelect,
  FormField,
  Input,
  Modal,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { ConfirmDialog, EmptyState, ErrorState } from "@/components/feedback";
import { SearchInput } from "@/components/forms";

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];

const EMPTY_FORM = {
  name: "",
  image: null,
  isActive: true,
};

export default function AdminCategoriesClient() {
  const {
    isAuthenticated,
    isLoading: authLoading,
    authFetch,
    isAdmin,
    hasPermission,
  } = useAuth();
  const { showToast } = useCart();

  const [categories, setCategories] = useState([]);
  const [counts, setCounts] = useState({ total: 0, active: 0, inactive: 0 });
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Inline active/inactive toggle
  const [updatingId, setUpdatingId] = useState(null);

  // Add / edit modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const fileInputRef = useRef(null);

  // Delete confirmation
  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const canCreate = hasPermission("categories.create");
  const canEdit = hasPermission("categories.edit");
  const canDelete = hasPermission("categories.delete");
  const canView = hasPermission("categories.view");

  const fetchCategories = useCallback(async () => {
    try {
      setLoading(true);
      setFetchError("");
      const res = await authFetch(
        "/api/categories?includeInactive=true&includeCounts=true",
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to load categories");
      }
      setCategories(data.categories || []);
      if (data.counts) setCounts(data.counts);
    } catch (err) {
      console.error("Error fetching categories:", err);
      setFetchError(err.message || "Could not load categories");
      showToast(err.message || "Could not load categories", "error", "Error");
    } finally {
      setLoading(false);
    }
  }, [authFetch, showToast]);

  useEffect(() => {
    if (!authLoading && isAuthenticated && isAdmin && canView) {
      void fetchCategories();
    }
  }, [authLoading, isAuthenticated, isAdmin, canView, fetchCategories]);

  const handleQuickToggleActive = async (category) => {
    const categoryId = category._id || category.id;
    if (updatingId === categoryId) return;
    try {
      setUpdatingId(categoryId);
      const res = await authFetch(`/api/categories/${categoryId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !category.isActive }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Could not update category");
      }
      showToast(
        `"${category.name}" is now ${category.isActive ? "Inactive" : "Active"}`,
        "success",
        "Status Updated",
      );
      await fetchCategories();
    } catch (err) {
      showToast(err.message || "Could not update category", "error", "Error");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!categoryToDelete || isDeleting) return;
    try {
      setIsDeleting(true);
      const res = await authFetch(
        `/api/categories/${categoryToDelete._id || categoryToDelete.id}`,
        { method: "DELETE" },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to delete category");
      }
      showToast(
        `Category "${categoryToDelete.name}" deleted`,
        "success",
        "Deleted",
      );
      setCategoryToDelete(null);
      await fetchCategories();
    } catch (err) {
      showToast(err.message || "Failed to delete category", "error", "Error");
    } finally {
      setIsDeleting(false);
    }
  };

  const openCreateModal = () => {
    setEditingCategory(null);
    setForm(EMPTY_FORM);
    setFormError("");
    setIsFormOpen(true);
  };

  const openEditModal = (category) => {
    setEditingCategory(category);
    setForm({
      name: category.name || "",
      image: category.imageObject || (category.image ? { url: category.image } : null),
      isActive: category.isActive !== false,
    });
    setFormError("");
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    if (isSubmitting || uploadingImage) return;
    setIsFormOpen(false);
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast(`${file.name} must be smaller than 5MB`, "error", "Upload Failed");
      e.target.value = "";
      return;
    }
    if (
      !["image/jpeg", "image/jpg", "image/png", "image/webp", "image/avif"].includes(
        file.type,
      )
    ) {
      showToast(`${file.name} is not a supported image type`, "error", "Upload Failed");
      e.target.value = "";
      return;
    }

    try {
      setUploadingImage(true);
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "categories");

      const res = await authFetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Image upload failed");
      }
      setForm((prev) => ({ ...prev, image: data.image }));
      showToast("Image uploaded successfully", "success", "Upload Complete");
    } catch (err) {
      showToast(err.message || "Image upload failed", "error", "Upload Failed");
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = form.name.trim();
    if (!trimmedName) {
      setFormError("Category name is required");
      return;
    }
    if (!form.image?.url) {
      setFormError("Please upload a category image");
      return;
    }

    try {
      setIsSubmitting(true);
      setFormError("");
      const payload = {
        name: trimmedName,
        image: {
          url: form.image.url,
          publicId: form.image.publicId || null,
          alt: form.image.alt || trimmedName,
        },
        isActive: form.isActive,
      };

      const isEditing = Boolean(editingCategory);
      const categoryId = editingCategory?._id || editingCategory?.id;
      const res = await authFetch(
        isEditing ? `/api/categories/${categoryId}` : "/api/categories",
        {
          method: isEditing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save category");
      }

      showToast(
        isEditing
          ? `Category "${trimmedName}" updated`
          : `Category "${trimmedName}" created`,
        "success",
        isEditing ? "Category Updated" : "Category Created",
      );
      setIsFormOpen(false);
      setEditingCategory(null);
      await fetchCategories();
    } catch (err) {
      setFormError(err.message || "Failed to save category");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!authLoading && (!isAuthenticated || !isAdmin || !canView)) {
    return (
      <ErrorState
        variant="warning"
        title="Administrator Privileges Required"
        description="You need category viewing permission to manage storefront categories."
        action={
          <Button href="/admin/login" size="sm">
            Sign In to Admin Portal
          </Button>
        }
      />
    );
  }

  const search = searchInput.trim().toLowerCase();
  const visibleCategories = categories.filter((category) => {
    const matchesSearch =
      !search ||
      category.name?.toLowerCase().includes(search) ||
      category.slug?.toLowerCase().includes(search);
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && category.isActive) ||
      (statusFilter === "inactive" && !category.isActive);
    return matchesSearch && matchesStatus;
  });

  const metricCards = [
    {
      label: "Total Categories",
      value: counts.total,
      icon: Tags,
      valueClass: "text-[#292D22]",
      iconClass: "text-[#606B45]",
    },
    {
      label: "Active on Store",
      value: counts.active,
      icon: CheckCircle2,
      valueClass: "text-emerald-700",
      iconClass: "text-emerald-600",
    },
    {
      label: "Inactive",
      value: counts.inactive,
      icon: EyeOff,
      valueClass: "text-[#77796D]",
      iconClass: "text-[#77796D]",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-[#77796D]">
          Manage storefront categories, their images, and their visibility.
        </p>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchCategories()}
            disabled={loading}
            leftIcon={
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin text-[#606B45]" : ""}`}
              />
            }
          >
            Refresh
          </Button>
          {canCreate && (
            <Button
              type="button"
              onClick={openCreateModal}
              size="sm"
              leftIcon={<Plus className="w-3.5 h-3.5" />}
            >
              Add Category
            </Button>
          )}
        </div>
      </div>

      {/* Summary Metric Cards */}
      <div className="grid grid-cols-3 gap-3.5">
        {metricCards.map(({ label, value, icon: Icon, valueClass, iconClass }) => (
          <Card key={label} padding="sm">
            <div className="flex items-center justify-between text-[#77796D] text-xs mb-1">
              <span>{label}</span>
              <Icon className={`w-4 h-4 ${iconClass}`} />
            </div>
            <p className={`text-xl sm:text-2xl font-bold font-heading ${valueClass}`}>
              {value}
            </p>
          </Card>
        ))}
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="p-4 border-b border-[#EAE6D8] flex flex-col md:flex-row gap-3">
          <SearchInput
            size="sm"
            wrapperClassName="flex-1"
            placeholder="Search categories by name..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onClear={() => setSearchInput("")}
          />
          <FilterSelect
            id="category-status-filter"
            ariaLabel="Filter categories by status"
            value={statusFilter}
            options={STATUS_FILTER_OPTIONS}
            minMenuWidth={180}
            className="md:!w-44"
            onValueChange={setStatusFilter}
          />
        </div>

        {loading && categories.length === 0 ? (
          <div className="p-5 space-y-3">
            {[...Array(4)].map((_, idx) => (
              <Skeleton key={idx} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        ) : fetchError && categories.length === 0 ? (
          <div className="p-8">
            <ErrorState
              centered={false}
              title="Could not load categories"
              description={fetchError}
              action={
                <Button size="sm" onClick={() => fetchCategories()}>
                  Retry
                </Button>
              }
            />
          </div>
        ) : visibleCategories.length === 0 ? (
          <EmptyState
            bordered={false}
            icon={<Tags className="w-6 h-6" />}
            title="No categories found"
            description={
              categories.length === 0
                ? "Get started by adding your first storefront category."
                : "Try a different search or status filter."
            }
            action={
              categories.length === 0 && canCreate ? (
                <Button size="sm" onClick={openCreateModal}>
                  Add Category
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow interactive={false}>
                    <TableHead>Category</TableHead>
                    <TableHead>Visibility</TableHead>
                    {(canEdit || canDelete) && (
                      <TableHead className="text-right">Actions</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleCategories.map((category) => {
                    const categoryId = category._id || category.id;
                    const isBusy = updatingId === categoryId;
                    return (
                      <TableRow key={categoryId}>
                        <TableCell className="min-w-[240px]">
                          <div className="flex items-center gap-3">
                            <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0">
                              {category.image ? (
                                <Image
                                  src={category.image}
                                  alt={category.name}
                                  fill
                                  sizes="56px"
                                  className="object-cover"
                                  unoptimized
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[#858E69]">
                                  <ImageIcon className="w-4 h-4" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-[#292D22] truncate">
                                {category.name}
                              </p>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell>
                          {canEdit ? (
                            <FilterSelect
                              id={`category-status-${categoryId}`}
                              loading={isBusy}
                              value={category.isActive ? "active" : "inactive"}
                              ariaLabel={`Visibility for ${category.name}`}
                              options={[
                                { value: "active", label: "Active" },
                                { value: "inactive", label: "Inactive" },
                              ]}
                              minMenuWidth={160}
                              className="!h-8 !w-28 !rounded-lg !px-2.5 !text-[11px]"
                              onValueChange={() => handleQuickToggleActive(category)}
                            />
                          ) : (
                            <Badge
                              variant={category.isActive ? "success" : "neutral"}
                              size="xs"
                              dot
                            >
                              {category.isActive ? "Active" : "Inactive"}
                            </Badge>
                          )}
                        </TableCell>

                        {(canEdit || canDelete) && (
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              {canEdit && (
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Edit ${category.name}`}
                                  onClick={() => openEditModal(category)}
                                >
                                  <Edit className="w-4 h-4" />
                                </Button>
                              )}
                              {canDelete && (
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Delete ${category.name}`}
                                  onClick={() => setCategoryToDelete(category)}
                                  className="text-red-600 hover:text-red-700"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              )}
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-[#EAE6D8]">
              {visibleCategories.map((category) => {
                const categoryId = category._id || category.id;
                return (
                  <div key={categoryId} className="p-4 flex items-start gap-3">
                    <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0">
                      {category.image ? (
                        <Image
                          src={category.image}
                          alt={category.name}
                          fill
                          sizes="48px"
                          className="object-cover"
                          unoptimized
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[#858E69]">
                          <ImageIcon className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm text-[#292D22] truncate">
                        {category.name}
                      </p>
                      <div className="mt-1.5">
                        <Badge
                          variant={category.isActive ? "success" : "neutral"}
                          size="xs"
                          dot
                        >
                          {category.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                    </div>
                    {(canEdit || canDelete) && (
                      <div className="flex items-center gap-1 shrink-0">
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Edit ${category.name}`}
                            onClick={() => openEditModal(category)}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Delete ${category.name}`}
                            onClick={() => setCategoryToDelete(category)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Card>

      {/* Add / Edit Category Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={handleCloseForm}
        title={editingCategory ? "Edit Category" : "Add Category"}
        description="Set the category name, image, and storefront visibility."
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {formError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {formError}
            </div>
          )}

          <FormField label="Category Name" htmlFor="category-name" required>
            <Input
              id="category-name"
              type="text"
              maxLength={100}
              placeholder="e.g. Outerwear"
              value={form.name}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, name: e.target.value }))
              }
            />
          </FormField>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-[#292D22]">
              Category Image <span className="text-red-500">*</span>
            </span>

            {form.image?.url ? (
              <div className="flex items-center gap-4 rounded-2xl border border-[#EAE6D8] bg-[#F7F5EC]/40 p-3">
                <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shrink-0">
                  <Image
                    src={form.image.url}
                    alt={form.name || "Category image"}
                    fill
                    sizes="80px"
                    className="object-cover"
                    unoptimized
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingImage}
                    leftIcon={<Upload className="w-3.5 h-3.5" />}
                  >
                    Replace
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setForm((prev) => ({ ...prev, image: null }))}
                    disabled={uploadingImage}
                  >
                    Remove
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingImage}
                className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#D6D0BC] bg-[#F7F5EC]/40 px-4 py-8 text-center transition-colors hover:border-[#606B45] disabled:opacity-60"
              >
                <Upload className="w-5 h-5 text-[#606B45]" />
                <span className="text-sm font-medium text-[#292D22]">
                  {uploadingImage ? "Uploading image..." : "Upload category image"}
                </span>
                <span className="text-[11px] text-[#77796D]">
                  JPG, PNG, WEBP, or AVIF · Up to 5MB
                </span>
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/jpg,image/png,image/webp,image/avif"
              onChange={handleImageUpload}
              className="hidden"
              disabled={uploadingImage}
            />
          </div>

          <Checkbox
            id="category-active"
            label="Active on storefront"
            description="Inactive categories are hidden from customers."
            checked={form.isActive}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, isActive: e.target.checked }))
            }
          />

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCloseForm}
              disabled={isSubmitting || uploadingImage}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              size="sm"
              loading={isSubmitting}
              disabled={uploadingImage}
            >
              {editingCategory ? "Save Changes" : "Create Category"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(categoryToDelete) && canDelete}
        onClose={() => setCategoryToDelete(null)}
        onConfirm={handleDeleteConfirm}
        isLoading={isDeleting}
        variant="danger"
        icon={<Trash2 className="w-6 h-6" />}
        title="Delete Category?"
        description={
          categoryToDelete
            ? `Are you sure you want to delete "${categoryToDelete.name}"? Products keep their existing category text, but this category will no longer appear on the storefront.`
            : ""
        }
        confirmLabel="Delete"
        cancelLabel="Cancel"
      />
    </div>
  );
}
