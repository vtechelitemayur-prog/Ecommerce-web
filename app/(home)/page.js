import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Star,
  Truck,
  RefreshCw,
  Shield,
  Leaf,
  Sparkles,
  CheckCircle2,
  Camera,
} from "lucide-react";
import connectDB from "@/lib/db";
import Product from "@/models/Product";
import Category from "@/models/Category";
import { getProductDisplayLimit } from "@/services/settings/settings.service";
import {
  products as staticFallbackProducts,
  categories as staticCategories,
} from "@/data/products";
import { serializeProducts } from "@/utils/serialize";
import ProductCard from "@/components/products/ProductCard";
import DealsSection from "@/components/storefront/DealsSection";
import FaqSection from "@/components/storefront/FaqSection";
import { Avatar, Badge, Button, Card } from "@/components/ui";
import { LoadingState } from "@/components/feedback";

export const instant = false;

async function HomePageContent() {
  // connection() opts this Server Component out of static prerendering.
  // Required in Next.js 16 (cacheComponents: true) whenever the component
  // uses per-request dynamic values such as new Date() inside Mongoose queries.
  await connection();

  let activeProducts = [];
  let activeCategories = [];

  try {
    await connectDB();
    const displayLimit = await getProductDisplayLimit();
    // Customer storefront: only active, in-stock products in the admin's saved
    // merchandising order, capped by the configured display limit.
    let query = Product.find({ status: "active", stock: { $gt: 0 } }).sort({
      sortOrder: 1,
      createdAt: -1,
    });
    if (displayLimit !== "all") {
      query = query.limit(displayLimit);
    }
    const raw = await query.lean();
    if (raw && raw.length > 0) {
      activeProducts = serializeProducts(raw);
    }

    // Customer storefront: only admin-managed active categories.
    const rawCategories = await Category.find({ isActive: true })
      .sort({ sortOrder: 1, name: 1 })
      .lean();
    if (rawCategories && rawCategories.length > 0) {
      activeCategories = rawCategories.map((category) => ({
        name: category.name,
        image: category.image?.url || "",
      }));
    }
  } catch (err) {
    if (err?.digest === "NEXT_PRERENDER_INTERRUPTED") throw err;
    console.warn("HomePage MongoDB fallback:", err?.message);
  }

  // Show admin-managed categories when available, otherwise the static fallback.
  const categoryList =
    activeCategories.length > 0 ? activeCategories : staticCategories;

  // Use live active products from database if available, else serialized static fallback
  const productSource =
    activeProducts.length > 0
      ? activeProducts
      : serializeProducts(staticFallbackProducts);

  const featured = productSource.filter((p) => p.isFeatured).length >= 4
    ? productSource.filter((p) => p.isFeatured).slice(0, 4)
    : productSource.slice(0, 4);

  const bestsellers = productSource.filter((p) => p.isBestSeller).length >= 4
    ? productSource.filter((p) => p.isBestSeller).slice(0, 4)
    : productSource.slice(0, 4);

  const newArrivals = productSource.filter((p) => p.isNewArrival).length >= 4
    ? productSource.filter((p) => p.isNewArrival).slice(0, 4)
    : productSource.slice(0, 4);

  const dealProducts = productSource.filter((p) => p.originalPrice && p.originalPrice > p.price).length > 0
    ? productSource.filter((p) => p.originalPrice && p.originalPrice > p.price).slice(0, 4)
    : productSource.slice(0, 4);

  return (
    <div className="bg-[#F7F5EC]">
      {/* ─── 1. PrebuiltUI-Inspired Split Editorial Hero ─── */}
      <section className="relative overflow-hidden border-b border-[#EAE6D8] bg-gradient-to-b from-[#F7F5EC] via-[#F7F5EC] to-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Hero Left Copy */}
            <div className="lg:col-span-6 space-y-6">
              <div className="inline-flex items-center gap-2 bg-white border border-[#EAE6D8] rounded-full px-3.5 py-1.5 shadow-2xs">
                <Sparkles className="w-3.5 h-3.5 text-[#606B45]" />
                <span className="text-xs font-medium text-[#414B30] tracking-wide">
                  New Season Collection 2026
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-semibold text-[#292D22] tracking-tight leading-[1.1] font-heading">
                Modern Menswear Crafted with{" "}
                <span className="text-[#606B45]">Intention.</span>
              </h1>

              <p className="text-[#77796D] text-sm sm:text-base leading-relaxed max-w-lg">
                Discover refined essentials, textured outerwear, and tailored
                silhouettes engineered from organic cotton and European linen.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <Button
                  href="/products"
                  size="lg"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                >
                  Explore Collection
                </Button>
                <Button href="/#lookbook" variant="outline" size="lg">
                  View Lookbook
                </Button>
              </div>

              {/* Social Proof */}
              <div className="pt-4 flex items-center gap-4 text-xs text-[#77796D] border-t border-[#EAE6D8]">
                <div className="flex -space-x-2">
                  <Avatar initials="AK" size="sm" tone="primary" className="rounded-full ring-2 ring-white" />
                  <Avatar initials="MS" size="sm" tone="dark" className="rounded-full ring-2 ring-white" />
                  <Avatar initials="VK" size="sm" tone="light" className="rounded-full ring-2 ring-white" />
                </div>
                <div>
                  <div className="flex items-center gap-1 text-[#606B45]">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="w-3 h-3 fill-current" />
                    ))}
                  </div>
                  <p className="mt-0.5">
                    <strong className="text-[#292D22]">4.9/5</strong> from over
                    1,200+ gentlemen
                  </p>
                </div>
              </div>
            </div>

            {/* Hero Right Visual Banner */}
            <div className="lg:col-span-6 relative">
              <div className="relative h-[380px] sm:h-[480px] lg:h-[540px] rounded-3xl overflow-hidden shadow-lg border border-[#EAE6D8]">
                <Image
                  src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1200&q=85"
                  alt="Mayur Poshak Signature Look"
                  fill
                  className="object-cover object-top"
                  priority
                  unoptimized
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#292D22]/60 via-transparent to-transparent" />

                {/* Floating Tag */}
                <div className="absolute bottom-5 left-5 right-5 sm:right-auto sm:max-w-xs bg-white/95 backdrop-blur-md p-4 rounded-2xl border border-[#EAE6D8] shadow-md">
                  <span className="text-[10px] uppercase tracking-wider font-semibold text-[#858E69] block mb-0.5">
                    Featured Ensemble
                  </span>
                  <h4 className="text-xs sm:text-sm font-semibold text-[#292D22] font-heading">
                    Minimalist Earth-Tone Look
                  </h4>
                  <p className="text-[11px] text-[#77796D] mt-0.5">
                    Organic cotton tailored overshirt in sage & beige.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 2. Trust Badges Strip ─── */}
      <section className="bg-white border-b border-[#EAE6D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-[#EAE6D8]">
            {[
              {
                icon: Truck,
                title: "Free Express Shipping",
                text: "Complimentary on orders over $150",
              },
              {
                icon: RefreshCw,
                title: "30-Day Easy Returns",
                text: "No questions asked exchange",
              },
              {
                icon: Shield,
                title: "Secure Checkout",
                text: "100% encrypted bank-grade security",
              },
              {
                icon: Leaf,
                title: "Ethically Sourced",
                text: "100% organic & sustainable fibers",
              },
            ].map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className="flex items-center gap-3.5 py-5 px-4 sm:px-6"
              >
                <div className="w-10 h-10 bg-[#F7F5EC] border border-[#EAE6D8] rounded-xl flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 text-[#606B45]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[#292D22] font-semibold text-xs sm:text-sm font-heading">
                    {title}
                  </p>
                  <p className="text-[#77796D] text-[11px] sm:text-xs truncate">
                    {text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ─── 3. Featured Products ─── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 sm:mb-12 gap-4">
          <div>
            <span className="text-xs uppercase tracking-wider font-semibold text-[#858E69] block mb-1">
              Curated Selection
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#292D22] font-heading">
              Featured Products
            </h2>
          </div>
          <Link
            href="/products"
            className="text-xs font-semibold text-[#606B45] hover:text-[#414B30] flex items-center gap-1.5 transition-colors self-start sm:self-auto"
          >
            Explore All Products <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
          {featured.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* ─── 4. Shop by Category ─── */}
      <section className="bg-white border-y border-[#EAE6D8] py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#858E69] block mb-1">
              Categories
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#292D22] font-heading">
              Shop by Wardrobe Department
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
            {categoryList.map((category) => (
              <Link
                key={category.name}
                href={`/products?category=${encodeURIComponent(category.name)}`}
                className="group mp-card p-4 text-center hover:border-[#606B45] transition-all flex flex-col items-center"
              >
                <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden mb-3 bg-[#F7F5EC] border border-[#EAE6D8]">
                  {category.image ? (
                    <Image
                      src={category.image}
                      alt={category.name}
                      fill
                      className="object-cover group-hover:scale-110 transition-transform duration-300"
                      unoptimized
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#858E69]">
                      <Sparkles className="w-5 h-5" />
                    </div>
                  )}
                </div>
                <h3 className="text-xs sm:text-sm font-semibold text-[#292D22] group-hover:text-[#606B45] transition-colors font-heading">
                  {category.name}
                </h3>
                <span className="text-[10px] text-[#77796D] mt-0.5">
                  Explore
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ─── 5. Flash Deals with Live Countdown ─── */}
      <DealsSection products={dealProducts} />

      {/* ─── 6. New Arrivals ─── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 sm:mb-12 gap-4">
          <div>
            <span className="text-xs uppercase tracking-wider font-semibold text-[#858E69] block mb-1">
              Just Dropped
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#292D22] font-heading">
              New Arrivals
            </h2>
          </div>
          <Link
            href="/products?sort=newest"
            className="text-xs font-semibold text-[#606B45] hover:text-[#414B30] flex items-center gap-1.5 transition-colors self-start sm:self-auto"
          >
            View New Drops <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
          {newArrivals.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* ─── 7. Best Sellers ─── */}
      <section className="bg-white border-y border-[#EAE6D8] py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 sm:mb-12 gap-4">
            <div>
              <span className="text-xs uppercase tracking-wider font-semibold text-[#858E69] block mb-1">
                Customer Favorites
              </span>
              <h2 className="text-2xl sm:text-3xl font-semibold text-[#292D22] font-heading">
                Best Selling Pieces
              </h2>
            </div>
            <Link
              href="/products?sort=popular"
              className="text-xs font-semibold text-[#606B45] hover:text-[#414B30] flex items-center gap-1.5 transition-colors self-start sm:self-auto"
            >
              Shop Best Sellers <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
            {bestsellers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* ─── 8. Promotional Banner ─── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="relative rounded-3xl overflow-hidden bg-[#414B30] text-white p-8 sm:p-14 border border-[#606B45]/40 shadow-md">
          <div className="relative z-10 max-w-xl space-y-4">
            <span className="text-xs uppercase tracking-widest text-[#858E69] font-semibold">
              Limited Time Event
            </span>
            <h2 className="text-3xl sm:text-4xl font-semibold font-heading leading-tight">
              Enjoy 15% Off Your First Order With Code{" "}
              <span className="underline decoration-[#858E69]">OLIVE15</span>
            </h2>
            <p className="text-sm text-[#F7F5EC]/80 leading-relaxed">
              Step into thoughtful menswear. Free express delivery and easy
              30-day exchanges included on every order.
            </p>
            <div className="pt-2">
              <Button
                href="/products"
                variant="white"
                size="lg"
                rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
              >
                Claim Offer & Shop
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* ─── 9. Testimonials ─── */}
      <section className="bg-white border-y border-[#EAE6D8] py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-xl mx-auto mb-12">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#858E69] block mb-1">
              Testimonials
            </span>
            <h2 className="text-2xl sm:text-3xl font-semibold text-[#292D22] font-heading">
              What Gentlemen Are Saying
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                name: "Arjun Verma",
                role: "Architect, Mumbai",
                text: "The linen resort shirts are exceptional. The fabric feels luxurious, breathes effortlessly in heat, and holds its shape through full days.",
                avatar: "AV",
              },
              {
                name: "Rohan Mehta",
                role: "Product Designer, Bengaluru",
                text: "Clean minimalist design without aggressive branding. Perfect earth tones that match everything in my wardrobe.",
                avatar: "RM",
              },
              {
                name: "Vikram Singhania",
                role: "Creative Director, Delhi",
                text: "Fast shipping and the packaging was completely plastic-free. Mayur Poshak is officially my favorite menswear label.",
                avatar: "VS",
              },
            ].map((review) => (
              <Card
                key={review.name}
                variant="interactive"
                padding="md"
                className="flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex gap-0.5">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className="w-4 h-4 fill-[#606B45] text-[#606B45]"
                        />
                      ))}
                    </div>
                    <Badge
                      variant="subtle"
                      size="sm"
                      className="text-[#606B45]"
                      icon={<CheckCircle2 className="w-3 h-3" />}
                    >
                      Verified
                    </Badge>
                  </div>
                  <p className="text-[#77796D] text-sm leading-relaxed mb-6">
                    &ldquo;{review.text}&rdquo;
                  </p>
                </div>

                <div className="flex items-center gap-3 pt-4 border-t border-[#F7F5EC]">
                  <Avatar initials={review.avatar} size="md" className="rounded-full" />
                  <div>
                    <p className="text-[#292D22] font-semibold text-sm font-heading">
                      {review.name}
                    </p>
                    <p className="text-[11px] text-[#77796D]">{review.role}</p>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ─── 10. Frequently Asked Questions ─── */}
      <FaqSection />

      {/* ─── 11. Community Lookbook ─── */}
      <section id="lookbook" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="flex items-center justify-between mb-8">
          <div>
            <span className="text-xs uppercase tracking-wider font-semibold text-[#858E69] block mb-1">
              #MayurPoshak
            </span>
            <h2 className="text-2xl font-semibold text-[#292D22] font-heading">
              Styled by the Community
            </h2>
          </div>
          <span className="text-xs text-[#77796D] flex items-center gap-1.5">
            <Camera className="w-4 h-4 text-[#606B45]" /> Tag @mayurposhak
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {productSource.slice(0, 4).map((p, idx) => (
            <div
              key={idx}
              className="relative aspect-square rounded-2xl overflow-hidden border border-[#EAE6D8] shadow-xs group"
            >
              <Image
                src={p.image || p.images?.[0] || "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=800&q=80"}
                alt={p.name || "Community look"}
                fill
                className="object-cover group-hover:scale-105 transition-transform duration-300"
                unoptimized
              />
              <div className="absolute inset-0 bg-[#292D22]/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3 text-white text-xs">
                <span className="truncate">{p.name}</span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ─── 12. Philosophy / About ─── */}
      <section
        id="about"
        className="bg-[#414B30] py-14 sm:py-20 px-4 sm:px-6 lg:px-8 border-t border-[#606B45]/40"
      >
        <div className="max-w-4xl mx-auto text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#606B45] flex items-center justify-center mx-auto mb-6 shadow-sm">
            <Leaf className="w-6 h-6 text-white" />
          </div>
          <h2 className="text-3xl sm:text-4xl font-semibold text-white mb-5 font-heading">
            Our Craft & Philosophy
          </h2>
          <p className="text-[#EAE6D8] text-base sm:text-lg leading-relaxed mb-8 opacity-90">
            At Mayur Poshak, we design modern wardrobe foundations built to
            endure beyond fleeting seasons. Every garment combines natural
            fibers, responsible craftsmanship, and balanced tailoring.
          </p>
          <Link
            href="/products"
            className="border border-[#EAE6D8]/40 bg-white/5 hover:bg-white/15 text-white px-7 py-3.5 rounded-xl font-medium text-sm tracking-wide transition-all inline-flex items-center gap-2"
          >
            Explore Our Collection <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={<LoadingState message="" className="min-h-[60vh]" />}
    >
      <HomePageContent />
    </Suspense>
  );
}
