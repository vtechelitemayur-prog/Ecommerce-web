"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import Image from "next/image";
import {
  ArrowDown,
  ArrowUp,
  Upload,
  Trash2,
  Sparkles,
  Layers,
  DollarSign,
  Package,
  Image as ImageIcon,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  FormField,
  FilterSelect,
  Input,
  Label,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
} from "@/components/ui";
import { FormActions } from "@/components/forms";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";

const PRODUCT_STATUS_OPTIONS = [
  {
    value: "active",
    label: "Active",
    description: "Visible on the storefront",
    indicatorClassName: "bg-emerald-500",
    triggerClassName:
      "!border-emerald-200 !bg-emerald-50 !text-emerald-800 hover:!border-emerald-300",
  },
  {
    value: "draft",
    label: "Draft",
    description: "Hidden from shoppers until published",
    indicatorClassName: "bg-stone-400",
    triggerClassName:
      "!border-stone-200 !bg-stone-50 !text-stone-700 hover:!border-stone-300",
  },
  {
    value: "archived",
    label: "Archived",
    description: "Removed from the storefront",
    indicatorClassName: "bg-amber-500",
    triggerClassName:
      "!border-amber-200 !bg-amber-50 !text-amber-800 hover:!border-amber-300",
  },
];

const PRESET_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "One Size"];
const PRESET_COLORS = ["Olive", "Dark Olive", "Sand", "Ivory", "Charcoal", "Black", "Navy"];

export default function ProductForm({
  initialData = null,
  isEdit = false,
  onSubmit,
  onCancel,
  onDirtyChange,
  isSubmitting = false,
}) {
  const { authFetch } = useAuth();
  const { showToast } = useCart();
  const fileInputRef = useRef(null);
  const submitLockRef = useRef(false);
  const initialVariants = Array.isArray(initialData?.variants)
    ? initialData.variants
    : [];
  const initialCategory = initialData?.category || "";

  // General Details
  const [name, setName] = useState(initialData?.name || "");
  const [brand] = useState(initialData?.brand || "Mayur Poshak");
  const [category, setCategory] = useState(initialCategory);
  // Categories are managed in the admin Category Management page and loaded
  // dynamically from MongoDB for this picker.
  const [categories, setCategories] = useState([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [shortDescription] = useState(initialData?.shortDescription || "");
  const [description, setDescription] = useState(initialData?.description || "");

  // Pricing
  const [price, setPrice] = useState(initialData?.price !== undefined ? String(initialData.price) : "");
  const [originalPrice, setOriginalPrice] = useState(
    initialData?.originalPrice !== undefined && initialData?.originalPrice !== null
      ? String(initialData.originalPrice)
      : ""
  );

  // Images
  const initialImages = initialData?.imageObjects?.length
    ? initialData.imageObjects
    : initialData?.images?.length
    ? initialData.images.map((url) => ({ url }))
    : [];
  const [images, setImages] = useState(initialImages);
  const [uploadingImage, setUploadingImage] = useState(false);

  // Options & Variants
  const [sizes, setSizes] = useState(() =>
    initialData?.sizes?.length
      ? initialData.sizes
      : initialVariants.length
        ? [...new Set(initialVariants.map((variant) => variant.size).filter(Boolean))]
        : ["S", "M", "L", "XL"],
  );
  const [newSize, setNewSize] = useState("");
  const [colors, setColors] = useState(() =>
    initialData?.colors?.length
      ? initialData.colors
      : initialVariants.length
        ? [...new Set(initialVariants.map((variant) => variant.color).filter(Boolean))]
        : ["Olive", "Sand"],
  );
  const [newColor, setNewColor] = useState("");
  const [variants, setVariants] = useState(initialVariants);
  const [variantsEnabled, setVariantsEnabled] = useState(
    initialVariants.length > 0,
  );

  // Stock & SKU
  const [SKU, setSKU] = useState(initialData?.SKU || "");
  const [stock, setStock] = useState(initialData?.stock !== undefined ? String(initialData.stock) : "20");

  // Status & Badges
  const [status, setStatus] = useState(initialData?.status || "active");
  const [isFeatured, setIsFeatured] = useState(!!initialData?.isFeatured);
  const [isBestSeller, setIsBestSeller] = useState(!!initialData?.isBestSeller);
  const [isNewArrival, setIsNewArrival] = useState(
    initialData?.isNewArrival !== undefined ? !!initialData.isNewArrival : true
  );

  const [formError, setFormError] = useState("");

  const formSnapshot = JSON.stringify({
    name,
    brand,
    category,
    description,
    price,
    originalPrice,
    images,
    sizes,
    newSize,
    colors,
    newColor,
    variants,
    variantsEnabled,
    SKU,
    stock,
    status,
    isFeatured,
    isBestSeller,
    isNewArrival,
    uploadingImage,
  });
  const initialFormSnapshotRef = useRef(formSnapshot);

  // Load categories from MongoDB. Active categories are offered for new
  // products; editing also keeps the product's saved category selectable even
  // when it has since been deactivated.
  useEffect(() => {
    let cancelled = false;
    setCategoriesLoading(true);
    authFetch("/api/categories?includeInactive=true")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return;
        const list =
          data?.success && Array.isArray(data.categories)
            ? data.categories.filter((item) => item?.name)
            : [];
        setCategories(list);
        // New products default to the first active category.
        if (!isEdit && !initialCategory) {
          const firstActive = list.find((item) => item.isActive !== false);
          if (firstActive) {
            setCategory((previous) => previous || firstActive.name);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setCategoriesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authFetch, isEdit, initialCategory]);

  // The auto-selected default category must not count as a user edit, so reset
  // the dirty baseline once categories have finished loading.
  const categoriesBaselineSetRef = useRef(false);
  useEffect(() => {
    if (categoriesLoading || categoriesBaselineSetRef.current) return;
    categoriesBaselineSetRef.current = true;
    initialFormSnapshotRef.current = formSnapshot;
  }, [categoriesLoading, formSnapshot]);

  useEffect(() => {
    if (categoriesLoading) return;
    onDirtyChange?.(formSnapshot !== initialFormSnapshotRef.current);
  }, [formSnapshot, onDirtyChange, categoriesLoading]);

  // Offer only active categories, plus the product's current category when
  // editing so an existing (possibly inactive) value is preserved and shown.
  const categoryOptions = useMemo(() => {
    const options = categories
      .filter((item) => item.isActive !== false && item.name)
      .map((item) => ({ value: item.name, label: item.name }));

    if (
      initialCategory &&
      !options.some((option) => option.value === initialCategory)
    ) {
      const existing = categories.find((item) => item.name === initialCategory);
      options.push({
        value: initialCategory,
        label: initialCategory,
        description:
          existing && existing.isActive === false
            ? "Inactive category"
            : "Current category",
      });
    }

    if (category && !options.some((option) => option.value === category)) {
      options.push({
        value: category,
        label: category,
        description: "Current category",
      });
    }

    return options;
  }, [categories, initialCategory, category]);

  // Upload selected files sequentially so each completed image is retained on partial failure.
  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const invalidFile = files.find(
      (file) =>
        file.size > 5 * 1024 * 1024 ||
        !["image/jpeg", "image/jpg", "image/png", "image/webp", "image/avif"].includes(file.type),
    );
    if (invalidFile) {
      showToast(
        invalidFile.size > 5 * 1024 * 1024
          ? `${invalidFile.name} must be smaller than 5MB`
          : `${invalidFile.name} is not a supported image type`,
        "error",
        "Image Upload Failed",
      );
      e.target.value = "";
      return;
    }

    try {
      setUploadingImage(true);
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);

        const res = await authFetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || `Failed to upload ${file.name}`);
        }

        setImages((prev) => [...prev, data.image]);
      }

      showToast(
        `${files.length} image${files.length === 1 ? "" : "s"} uploaded successfully`,
        "success",
        "Upload Complete",
      );
    } catch (err) {
      showToast(err.message || "Image upload failed", "error", "Upload Failed");
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleRemoveImage = (indexToRemove) => {
    setImages((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleSetPrimaryImage = (index) => {
    if (index === 0) return;
    setImages((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      return [item, ...copy];
    });
  };

  const handleMoveImage = (index, direction) => {
    setImages((prev) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
      return next;
    });
  };

  // Sizes management
  const handleAddSize = (val) => {
    const trimmed = val.trim();
    if (trimmed && !sizes.includes(trimmed)) {
      setSizes((prev) => [...prev, trimmed]);
      setNewSize("");
    }
  };

  const handleRemoveSize = (val) => {
    setSizes((prev) => prev.filter((s) => s !== val));
  };

  // Colors management
  const handleAddColor = (val) => {
    const trimmed = val.trim();
    if (trimmed && !colors.includes(trimmed)) {
      setColors((prev) => [...prev, trimmed]);
      setNewColor("");
    }
  };

  const handleRemoveColor = (val) => {
    setColors((prev) => prev.filter((c) => c !== val));
  };

  // Generate Size x Color Variant Combinations
  const handleGenerateVariants = () => {
    if (sizes.length === 0 || colors.length === 0) {
      showToast("Please select at least one size and one color to generate variants", "error", "Variants");
      return;
    }

    const generated = [];
    const baseSkuPrefix = (SKU || name.slice(0, 3)).toUpperCase().replace(/[^A-Z0-9]/g, "");

    sizes.forEach((s) => {
      colors.forEach((c) => {
        const variantSku = `${baseSkuPrefix}-${s}-${c.slice(0, 3).toUpperCase()}`;
        // Preserve existing stock if present
        const existing = variants.find((v) => v.size === s && v.color === c);
        generated.push({
          size: s,
          color: c,
          sku: existing ? existing.sku : variantSku,
          stock: existing ? existing.stock : 0,
        });
      });
    });

    setVariants(generated);
    showToast(`Generated ${generated.length} variant combinations`, "success", "Matrix Created");
  };

  const handleVariantStockChange = (index, val) => {
    const parsed = Math.max(0, parseInt(val, 10) || 0);
    setVariants((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], stock: parsed };
      return copy;
    });
  };

  const handleVariantSkuChange = (index, val) => {
    setVariants((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], sku: val.toUpperCase().trim() };
      return copy;
    });
  };

  // Total stock computation
  const totalStock = variantsEnabled
    ? variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0)
    : Math.max(0, parseInt(stock, 10) || 0);

  // Form Submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    if (isSubmitting || uploadingImage || submitLockRef.current) return;

    if (!name.trim()) {
      setFormError("Product name is required");
      return;
    }

    if (!description.trim()) {
      setFormError("Product description is required");
      return;
    }

    if (!category.trim()) {
      setFormError("Product category is required");
      return;
    }

    const masterSKU = SKU.trim().toUpperCase();
    if (!masterSKU) {
      setFormError("Master SKU is required");
      return;
    }

    const parsedPrice = Number(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setFormError("Please enter a valid selling price");
      return;
    }

    const parsedOriginalPrice = originalPrice.trim()
      ? Number(originalPrice)
      : null;
    if (
      parsedOriginalPrice !== null &&
      (!Number.isFinite(parsedOriginalPrice) || parsedOriginalPrice < 0)
    ) {
      setFormError("Please enter a valid original price or leave it blank");
      return;
    }

    if (images.length === 0) {
      setFormError("Please provide at least one product image");
      return;
    }

    const parsedStock = stock.trim() ? Number(stock) : Number.NaN;
    if (!variantsEnabled && (!Number.isFinite(parsedStock) || parsedStock < 0)) {
      setFormError("Please enter a valid stock quantity");
      return;
    }

    if (variantsEnabled && (sizes.length === 0 || colors.length === 0)) {
      setFormError("Add at least one size and one color for variant inventory");
      return;
    }

    if (variantsEnabled && variants.length === 0) {
      setFormError("Generate at least one size and color variant before saving");
      return;
    }

    const productPayload = {
      name: name.trim(),
      brand: brand.trim() || "Mayur Poshak",
      category: category.trim(),
      shortDescription: shortDescription.trim(),
      description: description.trim(),
      price: parsedPrice,
      originalPrice: parsedOriginalPrice,
      images,
      sizes: variantsEnabled
        ? sizes
        : initialVariants.length > 0
          ? []
          : initialData?.sizes || [],
      colors: variantsEnabled
        ? colors
        : initialVariants.length > 0
          ? []
          : initialData?.colors || [],
      SKU: masterSKU,
      stock: variantsEnabled ? totalStock : parsedStock,
      variants: variantsEnabled ? variants : [],
      status,
      isFeatured,
      isBestSeller,
      isNewArrival,
    };

    submitLockRef.current = true;
    try {
      await onSubmit(productPayload);
    } catch (error) {
      setFormError(error.message || "Could not save product");
    } finally {
      submitLockRef.current = false;
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto max-w-4xl space-y-8 rounded-2xl border border-[#EAE6D8] bg-white p-4 shadow-sm sm:p-7"
    >
      {formError && <Alert variant="error">{formError}</Alert>}

      <section className="space-y-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#292D22]">
            <Package aria-hidden="true" className="h-4 w-4 text-[#606B45]" />
            Basic Information
          </h3>
          <p className="mt-1 text-xs text-[#77796D]">
            Product name, brand, category, and description.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            label="Product Name"
            htmlFor="product-name"
            required
            className="sm:col-span-2"
          >
            <Input
              id="product-name"
              type="text"
              required
              minLength={2}
              maxLength={150}
              placeholder="e.g. Linen Relaxed Overcoat"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="font-medium"
            />
          </FormField>

          <FormField
            label="Brand"
            htmlFor="product-brand"
            hint="Default for new products; existing brand values are preserved."
          >
            <Input
              id="product-brand"
              type="text"
              value={brand}
              readOnly
            />
          </FormField>

          <FormField
            label="Category"
            htmlFor="product-category"
            required
            hint="Managed in Category Management. New products list active categories only."
          >
            <FilterSelect
              id="product-category"
              ariaLabel="Product category"
              value={category}
              options={categoryOptions}
              onValueChange={setCategory}
              loading={categoriesLoading}
              minMenuWidth={220}
              className="!h-10"
            />
            {!categoriesLoading && categoryOptions.length === 0 && (
              <p className="mt-1.5 text-[11px] text-amber-600">
                No active categories available. Add one in Category Management first.
              </p>
            )}
          </FormField>

          <FormField
            label="Description"
            htmlFor="product-description"
            required
            className="sm:col-span-2"
          >
            <Textarea
              id="product-description"
              required
              rows={5}
              placeholder="Describe the product, materials, fit, and care details."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </FormField>
        </div>
      </section>

      <section className="space-y-4 border-t border-[#EAE6D8] pt-6">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#292D22]">
            <DollarSign aria-hidden="true" className="h-4 w-4 text-[#606B45]" />
            Pricing & SKU
          </h3>
          <p className="mt-1 text-xs text-[#77796D]">
            Set the selling price and a unique master SKU.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <FormField label="Selling Price" htmlFor="product-price" required>
            <Input
              id="product-price"
              type="number"
              step="0.01"
              min="0"
              required
              placeholder="189.00"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="font-semibold"
            />
          </FormField>

          <FormField
            label="Original Price"
            htmlFor="product-original-price"
            hint="Optional. Leave blank when there is no discount."
          >
            <Input
              id="product-original-price"
              type="number"
              step="0.01"
              min="0"
              placeholder="240.00"
              value={originalPrice}
              onChange={(e) => setOriginalPrice(e.target.value)}
            />
          </FormField>

          <FormField
            label="Master SKU"
            htmlFor="product-sku"
            required
            hint="Must be unique across products."
          >
            <Input
              id="product-sku"
              type="text"
              required
              maxLength={80}
              placeholder="e.g. MP-LNB-01"
              value={SKU}
              onChange={(e) => setSKU(e.target.value.toUpperCase())}
              className="font-mono uppercase"
            />
          </FormField>
        </div>
      </section>

      <section className="space-y-4 border-t border-[#EAE6D8] pt-6">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#292D22]">
            <ImageIcon aria-hidden="true" className="h-4 w-4 text-[#606B45]" />
            Product Images
            <span className="text-xs font-normal text-[#77796D]">
              ({images.length})
            </span>
          </h3>
          <p className="mt-1 text-xs text-[#77796D]">
            Upload images, reorder them, and choose the primary storefront image.
          </p>
        </div>

        {images.length > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {images.map((img, idx) => (
              <div
                key={`${img.publicId || img.url}-${idx}`}
                className="group relative aspect-[4/5] overflow-hidden rounded-xl border border-[#EAE6D8] bg-[#F7F5EC]"
              >
                <Image
                  src={img.url}
                  alt={img.alt || `Product Image ${idx + 1}`}
                  fill
                  sizes="(min-width: 1024px) 160px, (min-width: 640px) 25vw, 50vw"
                  className="object-cover"
                  unoptimized
                />
                {idx === 0 && (
                  <Badge
                    variant="sage"
                    size="xs"
                    className="absolute left-1.5 top-1.5 shadow-xs"
                  >
                    Primary
                  </Badge>
                )}
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-[#292D22]/65 p-2 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="white"
                      disabled={idx === 0}
                      onClick={() => handleMoveImage(idx, -1)}
                      aria-label={`Move image ${idx + 1} earlier`}
                      title="Move earlier"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      size="icon-xs"
                      variant="white"
                      disabled={idx === images.length - 1}
                      onClick={() => handleMoveImage(idx, 1)}
                      aria-label={`Move image ${idx + 1} later`}
                      title="Move later"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {idx !== 0 && (
                    <Button
                      type="button"
                      size="xs"
                      variant="white"
                      onClick={() => handleSetPrimaryImage(idx)}
                    >
                      Set Primary
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="danger"
                    onClick={() => handleRemoveImage(idx)}
                    aria-label="Remove image"
                    title="Remove Image"
                  >
                    <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp,image/avif"
            multiple
            onChange={handleFileUpload}
            className="hidden"
            id="product-file-upload"
            disabled={uploadingImage}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={uploadingImage}
            disabled={uploadingImage}
            onClick={() => fileInputRef.current?.click()}
          >
            {!uploadingImage && (
              <Upload aria-hidden="true" className="mr-1.5 h-4 w-4" />
            )}
            {uploadingImage ? "Uploading images..." : "Upload images"}
          </Button>
          <span className="text-[11px] text-[#77796D]">
            JPG, PNG, WEBP, or AVIF · Up to 5MB per image
          </span>
        </div>
      </section>

      <section className="space-y-5 border-t border-[#EAE6D8] pt-6">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-[#292D22]">
            <Layers aria-hidden="true" className="h-4 w-4 text-[#606B45]" />
            Variants & Inventory
          </h3>
          <p className="mt-1 text-xs text-[#77796D]">
            Track stock by size and color, or use one quantity for a simple product.
          </p>
        </div>

        <Checkbox
          id="variants-enabled"
          label="Enable size and color variants"
          description="Turning variants off removes variant-specific inventory and uses simple stock."
          checked={variantsEnabled}
          onChange={(event) => setVariantsEnabled(event.target.checked)}
        />

        {variantsEnabled ? (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <Label className="font-semibold">Available Sizes</Label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PRESET_SIZES.map((sizeOption) => {
                    const active = sizes.includes(sizeOption);
                    return (
                      <Button
                        type="button"
                        key={sizeOption}
                        size="xs"
                        variant={active ? "primary" : "outline"}
                        onClick={() =>
                          active
                            ? handleRemoveSize(sizeOption)
                            : handleAddSize(sizeOption)
                        }
                      >
                        {sizeOption}
                      </Button>
                    );
                  })}
                  {sizes
                    .filter((sizeOption) => !PRESET_SIZES.includes(sizeOption))
                    .map((sizeOption) => (
                      <Button
                        type="button"
                        key={sizeOption}
                        size="xs"
                        variant="primary"
                        onClick={() => handleRemoveSize(sizeOption)}
                        aria-label={`Remove size ${sizeOption}`}
                      >
                        {sizeOption} ×
                      </Button>
                    ))}
                </div>
                <div className="flex max-w-sm gap-2 pt-1">
                  <Input
                    type="text"
                    size="sm"
                    placeholder="Add a custom size"
                    value={newSize}
                    onChange={(event) => setNewSize(event.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleAddSize(newSize)}
                  >
                    Add
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <Label className="font-semibold">Available Colors</Label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PRESET_COLORS.map((colorOption) => {
                    const active = colors.includes(colorOption);
                    return (
                      <Button
                        type="button"
                        key={colorOption}
                        size="xs"
                        variant={active ? "dark" : "outline"}
                        onClick={() =>
                          active
                            ? handleRemoveColor(colorOption)
                            : handleAddColor(colorOption)
                        }
                      >
                        {colorOption}
                      </Button>
                    );
                  })}
                  {colors
                    .filter((colorOption) => !PRESET_COLORS.includes(colorOption))
                    .map((colorOption) => (
                      <Button
                        type="button"
                        key={colorOption}
                        size="xs"
                        variant="dark"
                        onClick={() => handleRemoveColor(colorOption)}
                        aria-label={`Remove color ${colorOption}`}
                      >
                        {colorOption} ×
                      </Button>
                    ))}
                </div>
                <div className="flex max-w-sm gap-2 pt-1">
                  <Input
                    type="text"
                    size="sm"
                    placeholder="Add a custom color"
                    value={newColor}
                    onChange={(event) => setNewColor(event.target.value)}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleAddColor(newColor)}
                  >
                    Add
                  </Button>
                </div>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleGenerateVariants}
              leftIcon={
                <Sparkles
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-[#606B45]"
                />
              }
            >
              Generate size × color combinations
            </Button>

            {variants.length > 0 ? (
              <>
                <Table containerClassName="rounded-xl border border-[#EAE6D8]">
                  <TableHeader>
                    <TableRow interactive={false}>
                      <TableHead>Size</TableHead>
                      <TableHead>Color</TableHead>
                      <TableHead>Variant SKU</TableHead>
                      <TableHead>Stock</TableHead>
                      <TableHead className="text-right">Remove</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {variants.map((variant, index) => (
                      <TableRow key={`${variant.size}-${variant.color}-${index}`}>
                        <TableCell className="font-semibold text-[#292D22]">
                          {variant.size}
                        </TableCell>
                        <TableCell className="text-[#77796D]">
                          {variant.color}
                        </TableCell>
                        <TableCell>
                          <Input
                            type="text"
                            size="sm"
                            value={variant.sku || ""}
                            onChange={(event) =>
                              handleVariantSkuChange(index, event.target.value)
                            }
                            className="w-36 font-mono uppercase"
                            aria-label={`${variant.size} ${variant.color} SKU`}
                          />
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            size="sm"
                            min="0"
                            step="1"
                            value={variant.stock}
                            onChange={(event) =>
                              handleVariantStockChange(index, event.target.value)
                            }
                            className="w-24 font-semibold"
                            aria-label={`${variant.size} ${variant.color} stock`}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() =>
                              setVariants((previous) =>
                                previous.filter(
                                  (_, variantIndex) => variantIndex !== index,
                                ),
                              )
                            }
                            aria-label={`Remove ${variant.size} ${variant.color} variant`}
                            className="text-[#77796D] hover:text-red-600"
                          >
                            <Trash2
                              aria-hidden="true"
                              className="h-3.5 w-3.5"
                            />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <p className="text-xs font-medium text-[#414B30]">
                  Total stock from variants: {totalStock}
                </p>
              </>
            ) : (
              <p className="text-xs text-[#77796D]">
                Generate combinations to set stock for each size and color.
              </p>
            )}
          </div>
        ) : (
          <FormField
            label="Stock Quantity"
            htmlFor="product-stock"
            required
            hint="One quantity is shared across the product."
          >
            <Input
              id="product-stock"
              type="number"
              min="0"
              step="1"
              required
              value={stock}
              onChange={(event) => setStock(event.target.value)}
              className="max-w-xs font-semibold"
            />
          </FormField>
        )}
      </section>

      <section className="space-y-4 border-t border-[#EAE6D8] pt-6">
        <div>
          <h3 className="text-sm font-semibold text-[#292D22]">
            Product Visibility
          </h3>
          <p className="mt-1 text-xs text-[#77796D]">
            Choose storefront availability and merchandising placements.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:items-end">
          <FormField label="Status" htmlFor="product-status" required>
            <FilterSelect
              id="product-status"
              ariaLabel="Product status"
              value={status}
              options={PRODUCT_STATUS_OPTIONS}
              onValueChange={setStatus}
              minMenuWidth={230}
              className="!h-10"
            />
          </FormField>

          <div className="sm:pb-2">
            <Checkbox
              id="product-featured"
              label="Featured product"
              checked={isFeatured}
              onChange={(event) => setIsFeatured(event.target.checked)}
            />
          </div>

          <div className="sm:pb-2">
            <Checkbox
              id="product-best-seller"
              label="Best seller"
              checked={isBestSeller}
              onChange={(event) => setIsBestSeller(event.target.checked)}
            />
          </div>

          <div className="sm:pb-2">
            <Checkbox
              id="product-new-arrival"
              label="New arrival"
              checked={isNewArrival}
              onChange={(event) => setIsNewArrival(event.target.checked)}
            />
          </div>
        </div>
      </section>

      {/* Action Buttons */}
      <FormActions
        cancelHref={onCancel ? undefined : "/admin/products"}
        onCancel={onCancel}
        cancelLabel="Cancel"
        submitLabel={isEdit ? "Save Changes" : "Create Product"}
        isSubmitting={isSubmitting}
        submitDisabled={uploadingImage}
        className="pt-2"
      />
    </form>
  );
}
