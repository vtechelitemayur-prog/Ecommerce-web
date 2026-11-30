"use client";

import { useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Upload,
  Plus,
  Trash2,
  X,
  Sparkles,
  Layers,
  DollarSign,
  Package,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";

const PRESET_CATEGORIES = [
  "Outerwear",
  "Tops",
  "Bottoms",
  "Knitwear",
  "Accessories",
];

const PRESET_SIZES = ["XS", "S", "M", "L", "XL", "XXL", "One Size"];
const PRESET_COLORS = ["Olive", "Dark Olive", "Sand", "Ivory", "Charcoal", "Black", "Navy"];

export default function ProductForm({
  initialData = null,
  isEdit = false,
  onSubmit,
  isSubmitting = false,
}) {
  const { authFetch } = useAuth();
  const { showToast } = useCart();
  const fileInputRef = useRef(null);

  // General Details
  const [name, setName] = useState(initialData?.name || "");
  const [slug, setSlug] = useState(initialData?.slug || "");
  const [brand, setBrand] = useState(initialData?.brand || "Mayur Poshak");
  const [category, setCategory] = useState(initialData?.category || "Outerwear");
  const [customCategory, setCustomCategory] = useState("");
  const [shortDescription, setShortDescription] = useState(initialData?.shortDescription || "");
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
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [uploadingImage, setUploadingImage] = useState(false);

  // Options & Variants
  const [sizes, setSizes] = useState(initialData?.sizes || ["S", "M", "L", "XL"]);
  const [newSize, setNewSize] = useState("");
  const [colors, setColors] = useState(initialData?.colors || ["Olive", "Sand"]);
  const [newColor, setNewColor] = useState("");
  const [variants, setVariants] = useState(initialData?.variants || []);

  // Stock & SKU
  const [SKU, setSKU] = useState(initialData?.SKU || "");
  const [stock, setStock] = useState(initialData?.stock !== undefined ? String(initialData.stock) : "20");

  // Status & Badges
  const [status, setStatus] = useState(initialData?.status || "active");
  const [isFeatured, setIsFeatured] = useState(!!initialData?.isFeatured);
  const [isNewArrival, setIsNewArrival] = useState(
    initialData?.isNewArrival !== undefined ? !!initialData.isNewArrival : true
  );

  const [formError, setFormError] = useState("");

  // Handle direct URL addition
  const handleAddImageUrl = () => {
    if (!imageUrlInput.trim()) return;
    try {
      new URL(imageUrlInput.trim());
      setImages((prev) => [...prev, { url: imageUrlInput.trim(), alt: name || "Product Image" }]);
      setImageUrlInput("");
    } catch {
      showToast("Please enter a valid image URL", "error", "Invalid URL");
    }
  };

  // Handle File Upload to /api/upload
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      showToast("Image must be smaller than 5MB", "error", "File Too Large");
      return;
    }

    try {
      setUploadingImage(true);
      const formData = new FormData();
      formData.append("file", file);

      const res = await authFetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to upload image");
      }

      setImages((prev) => [...prev, data.image]);
      showToast("Image uploaded successfully", "success", "Uploaded");
    } catch (err) {
      console.warn("Upload error:", err.message);
      showToast(err.message, "error", "Upload Failed");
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
          stock: existing ? existing.stock : 10,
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
  const totalStock = variants.length > 0
    ? variants.reduce((sum, v) => sum + (Number(v.stock) || 0), 0)
    : Math.max(0, parseInt(stock, 10) || 0);

  // Form Submission
  const handleSubmit = (e) => {
    e.preventDefault();
    setFormError("");

    if (!name.trim()) {
      setFormError("Product name is required");
      return;
    }

    if (!description.trim()) {
      setFormError("Product description is required");
      return;
    }

    const effectiveCategory = category === "Custom" ? customCategory.trim() : category;
    if (!effectiveCategory) {
      setFormError("Product category is required");
      return;
    }

    const parsedPrice = Number(price);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      setFormError("Please enter a valid selling price");
      return;
    }

    if (images.length === 0) {
      setFormError("Please provide at least one product image");
      return;
    }

    const productPayload = {
      name: name.trim(),
      slug: slug.trim() || undefined,
      brand: brand.trim() || "Mayur Poshak",
      category: effectiveCategory,
      shortDescription: shortDescription.trim(),
      description: description.trim(),
      price: parsedPrice,
      originalPrice: originalPrice ? Number(originalPrice) : null,
      images,
      sizes,
      colors,
      SKU: SKU.trim() || undefined,
      stock: totalStock,
      variants,
      status,
      isFeatured,
      isNewArrival,
    };

    onSubmit(productPayload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {formError && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-start gap-3 text-red-800 text-xs animate-fade-in">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
          <span>{formError}</span>
        </div>
      )}

      {/* Section 1: Basic Information */}
      <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 sm:p-8 shadow-2xs space-y-5">
        <div className="border-b border-[#EAE6D8] pb-4">
          <h2 className="text-base font-semibold text-[#292D22] font-heading flex items-center gap-2">
            <Package className="w-4 h-4 text-[#606B45]" /> General Information
          </h2>
          <p className="text-xs text-[#77796D]">Name, brand, category and descriptions</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#292D22] mb-1.5">
              Product Title *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Linen Relaxed Overcoat"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mp-input py-2.5 text-xs font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292D22] mb-1.5">
              URL Slug (Optional, auto-generated)
            </label>
            <input
              type="text"
              placeholder="e.g. linen-relaxed-overcoat"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="mp-input py-2.5 text-xs font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292D22] mb-1.5">
              Brand
            </label>
            <input
              type="text"
              placeholder="Mayur Poshak"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="mp-input py-2.5 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292D22] mb-1.5">
              Department / Category *
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mp-input py-2.5 text-xs bg-white cursor-pointer"
            >
              {PRESET_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              <option value="Custom">+ Custom Category</option>
            </select>
          </div>

          {category === "Custom" && (
            <div>
              <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                Custom Category Name *
              </label>
              <input
                type="text"
                placeholder="e.g. Festive Kurta"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                className="mp-input py-2.5 text-xs"
              />
            </div>
          )}

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#292D22] mb-1.5">
              Short Summary / Highlight
            </label>
            <input
              type="text"
              placeholder="Crafted from 100% European flax linen for maximum breathability."
              value={shortDescription}
              onChange={(e) => setShortDescription(e.target.value)}
              maxLength={250}
              className="mp-input py-2.5 text-xs"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#292D22] mb-1.5">
              Full Product Description *
            </label>
            <textarea
              required
              rows={4}
              placeholder="Detailed description, fabric composition, tailoring specs, and styling suggestions..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mp-input py-2.5 text-xs resize-y leading-relaxed"
            />
          </div>
        </div>
      </div>

      {/* Section 2: Pricing & Stock */}
      <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 sm:p-8 shadow-2xs space-y-5">
        <div className="border-b border-[#EAE6D8] pb-4">
          <h2 className="text-base font-semibold text-[#292D22] font-heading flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-[#606B45]" /> Pricing & Master SKU
          </h2>
          <p className="text-xs text-[#77796D]">Selling price, compare-at original price, and inventory</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#292D22] mb-1.5">
              Selling Price ($) *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              required
              placeholder="189.00"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="mp-input py-2.5 text-xs font-semibold"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292D22] mb-1.5">
              Original / Compare-at Price ($)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="240.00"
              value={originalPrice}
              onChange={(e) => setOriginalPrice(e.target.value)}
              className="mp-input py-2.5 text-xs"
            />
            <span className="text-[10px] text-[#77796D] mt-1 block">
              Leave blank if no discount applies
            </span>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292D22] mb-1.5">
              Master SKU
            </label>
            <input
              type="text"
              placeholder="e.g. MP-LNB-01"
              value={SKU}
              onChange={(e) => setSKU(e.target.value.toUpperCase())}
              className="mp-input py-2.5 text-xs font-mono uppercase"
            />
          </div>
        </div>
      </div>

      {/* Section 3: Product Imagery */}
      <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 sm:p-8 shadow-2xs space-y-5">
        <div className="border-b border-[#EAE6D8] pb-4 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#292D22] font-heading flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#606B45]" /> Product Images ({images.length})
            </h2>
            <p className="text-xs text-[#77796D]">Upload files or paste direct CDN image URLs</p>
          </div>
          <span className="text-[11px] text-[#858E69] font-medium">First image is primary thumbnail</span>
        </div>

        {/* Existing Images Gallery */}
        {images.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {images.map((img, idx) => (
              <div
                key={idx}
                className="group relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#F7F5EC] border border-[#EAE6D8] shadow-2xs"
              >
                <Image
                  src={img.url}
                  alt={img.alt || `Product Image ${idx + 1}`}
                  fill
                  className="object-cover"
                  unoptimized
                />
                {idx === 0 && (
                  <span className="absolute top-1.5 left-1.5 bg-[#606B45] text-white text-[9px] font-semibold px-2 py-0.5 rounded-full shadow-xs">
                    Primary
                  </span>
                )}
                <div className="absolute inset-0 bg-[#292D22]/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-1.5 p-2">
                  {idx !== 0 && (
                    <button
                      type="button"
                      onClick={() => handleSetPrimaryImage(idx)}
                      className="text-[10px] bg-white text-[#292D22] hover:bg-[#606B45] hover:text-white px-2 py-1 rounded-md transition-colors font-medium shadow-xs"
                    >
                      Set Primary
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRemoveImage(idx)}
                    className="p-1.5 bg-red-600 text-white rounded-full hover:bg-red-700 transition-colors shadow-xs"
                    title="Remove Image"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Upload Controls */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {/* File Upload to Cloudinary */}
          <div className="p-4 rounded-2xl bg-[#F7F5EC]/60 border border-dashed border-[#858E69]/60 flex flex-col items-center justify-center text-center">
            <Upload className="w-6 h-6 text-[#606B45] mb-2" />
            <p className="text-xs font-semibold text-[#292D22] mb-0.5">
              Upload from Computer
            </p>
            <p className="text-[11px] text-[#77796D] mb-3">
              PNG, JPG, WEBP up to 5MB
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
              id="product-file-upload"
              disabled={uploadingImage}
            />
            <label
              htmlFor="product-file-upload"
              className="mp-btn-outline px-4 py-2 text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
            >
              {uploadingImage ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading...
                </>
              ) : (
                "Choose File"
              )}
            </label>
          </div>

          {/* Direct URL input */}
          <div className="p-4 rounded-2xl bg-[#F7F5EC]/60 border border-[#EAE6D8] flex flex-col justify-center space-y-2">
            <p className="text-xs font-semibold text-[#292D22]">
              Add via Image URL
            </p>
            <p className="text-[11px] text-[#77796D]">
              Paste direct image link from Unsplash or CDN
            </p>
            <div className="flex gap-2">
              <input
                type="url"
                placeholder="https://images.unsplash.com/..."
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                className="mp-input py-2 text-xs flex-1"
              />
              <button
                type="button"
                onClick={handleAddImageUrl}
                className="mp-btn-primary px-3.5 py-2 text-xs font-medium shrink-0"
              >
                Add URL
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Section 4: Variants & Inventory Matrix */}
      <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 sm:p-8 shadow-2xs space-y-6">
        <div className="border-b border-[#EAE6D8] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#292D22] font-heading flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#606B45]" /> Options & Variant Inventory
            </h2>
            <p className="text-xs text-[#77796D]">
              Define sizes, colors, and separate stock quantities per combination
            </p>
          </div>
          <span className="text-xs font-semibold bg-[#F7F5EC] border border-[#EAE6D8] text-[#414B30] px-3 py-1 rounded-xl">
            Total Stock: {totalStock} units
          </span>
        </div>

        {/* Sizes Pill Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#292D22]">
            Available Sizes
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_SIZES.map((sz) => {
              const active = sizes.includes(sz);
              return (
                <button
                  type="button"
                  key={sz}
                  onClick={() => (active ? handleRemoveSize(sz) : handleAddSize(sz))}
                  className={`px-3 py-1 rounded-xl text-xs font-medium transition-all ${
                    active
                      ? "bg-[#606B45] text-white shadow-2xs"
                      : "bg-[#F7F5EC] text-[#77796D] border border-[#EAE6D8] hover:text-[#292D22]"
                  }`}
                >
                  {sz} {active && "✓"}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2 max-w-xs pt-1">
            <input
              type="text"
              placeholder="Add custom size (e.g. 32W x 34L)"
              value={newSize}
              onChange={(e) => setNewSize(e.target.value)}
              className="mp-input py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => handleAddSize(newSize)}
              className="mp-btn-outline px-3 py-1.5 text-xs font-medium shrink-0"
            >
              Add
            </button>
          </div>
        </div>

        {/* Colors Pill Selector */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#292D22]">
            Available Colors
          </label>
          <div className="flex flex-wrap items-center gap-1.5">
            {PRESET_COLORS.map((clr) => {
              const active = colors.includes(clr);
              return (
                <button
                  type="button"
                  key={clr}
                  onClick={() => (active ? handleRemoveColor(clr) : handleAddColor(clr))}
                  className={`px-3 py-1 rounded-xl text-xs font-medium transition-all ${
                    active
                      ? "bg-[#414B30] text-white shadow-2xs"
                      : "bg-[#F7F5EC] text-[#77796D] border border-[#EAE6D8] hover:text-[#292D22]"
                  }`}
                >
                  {clr} {active && "✓"}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2 max-w-xs pt-1">
            <input
              type="text"
              placeholder="Add custom color (e.g. Sage Green)"
              value={newColor}
              onChange={(e) => setNewColor(e.target.value)}
              className="mp-input py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={() => handleAddColor(newColor)}
              className="mp-btn-outline px-3 py-1.5 text-xs font-medium shrink-0"
            >
              Add
            </button>
          </div>
        </div>

        {/* Generate Variant Matrix Action */}
        <div className="pt-2">
          <button
            type="button"
            onClick={handleGenerateVariants}
            className="mp-btn-outline px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#606B45]" />
            Generate Size × Color Variant Combinations
          </button>
        </div>

        {/* Variant Table */}
        {variants.length > 0 ? (
          <div className="overflow-x-auto rounded-2xl border border-[#EAE6D8]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[#F7F5EC] text-[#77796D] text-[10px] uppercase font-semibold border-b border-[#EAE6D8]">
                  <th className="py-2.5 px-3">Size</th>
                  <th className="py-2.5 px-3">Color</th>
                  <th className="py-2.5 px-3">Variant SKU</th>
                  <th className="py-2.5 px-3">Stock Units</th>
                  <th className="py-2.5 px-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE6D8]">
                {variants.map((v, idx) => (
                  <tr key={idx} className="hover:bg-[#F7F5EC]/40">
                    <td className="py-2 px-3 font-semibold text-[#292D22]">{v.size}</td>
                    <td className="py-2 px-3 text-[#77796D]">{v.color}</td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={v.sku}
                        onChange={(e) => handleVariantSkuChange(idx, e.target.value)}
                        className="mp-input py-1 px-2 text-xs font-mono w-36 uppercase"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        min="0"
                        value={v.stock}
                        onChange={(e) => handleVariantStockChange(idx, e.target.value)}
                        className="mp-input py-1 px-2 text-xs w-24 font-semibold"
                      />
                    </td>
                    <td className="py-2 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-[#77796D] hover:text-red-500 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-[#F7F5EC]/60 border border-[#EAE6D8] flex items-center justify-between">
            <span className="text-xs text-[#77796D]">
              Single product stock (no separate size/color inventory):
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#292D22]">Units in stock:</span>
              <input
                type="number"
                min="0"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="mp-input py-1.5 px-2 text-xs w-28 font-semibold"
              />
            </div>
          </div>
        )}
      </div>

      {/* Section 5: Badges & Publishing Status */}
      <div className="bg-white rounded-3xl border border-[#EAE6D8] p-6 sm:p-8 shadow-2xs space-y-5">
        <div className="border-b border-[#EAE6D8] pb-4">
          <h2 className="text-base font-semibold text-[#292D22] font-heading">
            Visibility & Merchandising Badges
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#292D22] mb-1.5">
              Catalog Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mp-input py-2.5 text-xs bg-white cursor-pointer"
            >
              <option value="active">Active (Visible on Storefront)</option>
              <option value="draft">Draft (Hidden from customers)</option>
              <option value="archived">Archived (Discontinued)</option>
            </select>
          </div>

          <div className="flex items-center gap-3 pt-6">
            <input
              type="checkbox"
              id="isFeatured"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="w-4 h-4 rounded text-[#606B45] accent-[#606B45]"
            />
            <label htmlFor="isFeatured" className="text-xs font-medium text-[#292D22] cursor-pointer">
              Mark as Featured Product
            </label>
          </div>

          <div className="flex items-center gap-3 pt-6">
            <input
              type="checkbox"
              id="isNewArrival"
              checked={isNewArrival}
              onChange={(e) => setIsNewArrival(e.target.checked)}
              className="w-4 h-4 rounded text-[#606B45] accent-[#606B45]"
            />
            <label htmlFor="isNewArrival" className="text-xs font-medium text-[#292D22] cursor-pointer">
              Mark as New Arrival Drop
            </label>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-3 pt-4">
        <Link
          href="/admin/products"
          className="mp-btn-outline px-6 py-3 text-xs font-semibold"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isSubmitting}
          className="mp-btn-primary px-8 py-3 text-xs font-semibold inline-flex items-center gap-2 shadow-xs"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" /> Saving Product...
            </>
          ) : isEdit ? (
            "Update Product"
          ) : (
            "Publish Product to Store"
          )}
        </button>
      </div>
    </form>
  );
}
