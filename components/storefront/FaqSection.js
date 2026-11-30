"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, HelpCircle, ArrowRight } from "lucide-react";

const FAQ_ITEMS = [
  {
    q: "How long does shipping take and when is it free?",
    a: "Standard orders ship within 1–2 business days and arrive in 3–5 business days. Complimentary express shipping is automatically applied on all orders over $150.",
  },
  {
    q: "What is your return and exchange policy?",
    a: "We offer hassle-free 30-day returns and size exchanges on all unworn items with original tags attached. Start a return anytime via Customer Care.",
  },
  {
    q: "How do I choose the right size for Mayur Poshak apparel?",
    a: "Our tailored garments follow true-to-size standard measurements with relaxed modern silhouettes. For an oversized drape on shirts and knitwear, pick your regular size or size up one step.",
  },
  {
    q: "How should I care for European linen and merino wool pieces?",
    a: "Machine wash linen cold on a gentle cycle and line dry to preserve natural fiber texture. Merino wool items should be hand-washed cold or dry-cleaned and dried flat.",
  },
  {
    q: "Which payment methods do you accept?",
    a: "We support Cash on Delivery (COD), instant UPI payments (Google Pay, PhonePe, Paytm), and all major Credit/Debit cards through encrypted checkout.",
  },
];

export default function FaqSection() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section className="bg-white border-y border-[#EAE6D8] py-12 sm:py-20">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-8 sm:mb-12">
          <span className="inline-flex items-center gap-1.5 text-[#606B45] bg-[#F7F5EC] border border-[#EAE6D8] px-3 py-1 rounded-full text-[10px] sm:text-[11px] tracking-widest uppercase font-semibold mb-2 sm:mb-3">
            <HelpCircle className="w-3.5 h-3.5" /> Need Help?
          </span>
          <h2 className="text-2xl sm:text-4xl font-semibold text-[#292D22]">
            Frequently Asked Questions
          </h2>
          <p className="text-[#77796D] text-xs sm:text-sm mt-2 max-w-lg mx-auto">
            Everything you need to know about sizing, shipping, natural fabric care, and easy returns.
          </p>
        </div>

        <div className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={item.q}
                className={`rounded-2xl border transition-all duration-200 overflow-hidden ${
                  isOpen
                    ? "bg-[#F7F5EC]/70 border-[#606B45]/50 shadow-2xs"
                    : "bg-white border-[#EAE6D8] hover:border-[#858E69]"
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <span className="font-heading text-xs sm:text-sm font-semibold text-[#292D22]">
                    {item.q}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#606B45] shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-5 pb-4 pt-3 text-xs sm:text-sm text-[#77796D] leading-relaxed border-t border-[#EAE6D8]/60 animate-fade-in">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-8 text-center">
          <Link
            href="/products"
            className="mp-btn-outline inline-flex items-center gap-2 px-6 py-2.5 text-xs"
          >
            Continue Exploring Store <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
