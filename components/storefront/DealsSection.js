"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Clock, ArrowRight, Flame } from "lucide-react";
import { products as staticProducts } from "@/data/products";
import ProductCard from "@/components/products/ProductCard";
import { Badge, Button } from "@/components/ui";
import { Container } from "@/components/layout";

export default function DealsSection({ products: passedProducts }) {
  const [dealProducts, setDealProducts] = useState(
    passedProducts && passedProducts.length > 0
      ? passedProducts
      : staticProducts.filter((p) => p.originalPrice && p.originalPrice > p.price).slice(0, 4)
  );

  useEffect(() => {
    if (passedProducts && passedProducts.length > 0) {
      setDealProducts(passedProducts);
    } else {
      async function loadLiveDeals() {
        try {
          const res = await fetch("/api/products?status=active&limit=50", { cache: "no-store" });
          if (res.ok) {
            const data = await res.json();
            if (data.success && data.products) {
              const deals = data.products
                .filter((p) => p.originalPrice && p.originalPrice > p.price)
                .slice(0, 4);
              if (deals.length > 0) {
                setDealProducts(deals);
              }
            }
          }
        } catch (e) {
          // Fallback retained
        }
      }
      loadLiveDeals();
    }
  }, [passedProducts]);

  const [timeLeft, setTimeLeft] = useState({
    hours: 14,
    minutes: 36,
    seconds: 48,
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        let { hours, minutes, seconds } = prev;
        if (seconds > 0) {
          seconds -= 1;
        } else if (minutes > 0) {
          minutes -= 1;
          seconds = 59;
        } else if (hours > 0) {
          hours -= 1;
          minutes = 59;
          seconds = 59;
        } else {
          hours = 23;
          minutes = 59;
          seconds = 59;
        }
        return { hours, minutes, seconds };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const pad = (n) => String(n).padStart(2, "0");

  return (
    <Container as="section" className="py-12 sm:py-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 sm:mb-10">
        <div>
          <Badge
            variant="subtle"
            size="sm"
            className="bg-white text-[#606B45] tracking-widest uppercase mb-2 sm:mb-3"
            icon={<Flame className="w-3.5 h-3.5 text-[#606B45]" />}
          >
            Seasonal Markdowns
          </Badge>
          <h2 className="text-2xl sm:text-4xl font-semibold text-[#292D22]">
            Flash Deals & Special Offers
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Live Countdown Timer */}
          <div className="inline-flex items-center gap-2 bg-white border border-[#EAE6D8] rounded-xl px-3.5 py-2 shadow-2xs">
            <Clock className="w-4 h-4 text-[#606B45] shrink-0" />
            <span className="text-[11px] sm:text-xs font-medium text-[#77796D]">
              Ends in:
            </span>
            <div className="flex items-center gap-1 font-heading font-semibold text-xs sm:text-sm text-[#292D22]">
              <span className="bg-[#F7F5EC] border border-[#EAE6D8] px-1.5 py-0.5 rounded-md">
                {pad(timeLeft.hours)}h
              </span>
              <span>:</span>
              <span className="bg-[#F7F5EC] border border-[#EAE6D8] px-1.5 py-0.5 rounded-md">
                {pad(timeLeft.minutes)}m
              </span>
              <span>:</span>
              <span className="bg-[#606B45] text-white px-1.5 py-0.5 rounded-md">
                {pad(timeLeft.seconds)}s
              </span>
            </div>
          </div>

          <Button
            href="/products"
            variant="outline"
            size="sm"
            rightIcon={<ArrowRight className="w-3.5 h-3.5" />}
            className="hidden sm:inline-flex"
          >
            All Deals
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
        {dealProducts.map((p) => (
          <ProductCard key={p.id || p._id} product={p} />
        ))}
      </div>
    </Container>
  );
}
