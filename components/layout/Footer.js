"use client";

import { useState } from "react";
import Link from "next/link";
import { Leaf, Share2, Mail, MapPin, Phone, ArrowRight } from "lucide-react";
import { FaInstagram, FaTwitter } from "react-icons/fa";
import { useCart } from "@/contexts/CartContext";
import { Badge, Button, Input } from "@/components/ui";
import { Container } from "@/components/layout";

export default function Footer() {
  const { showToast } = useCart();
  const [newsletterEmail, setNewsletterEmail] = useState("");

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    showToast(
      `Subscribed ${newsletterEmail.trim()} to Mayur Poshak updates`,
      "success",
      "Newsletter Confirmed"
    );
    setNewsletterEmail("");
  };

  return (
    <footer className="bg-[#292D22] text-[#EAE6D8] mt-16 border-t border-[#414B30]">
      {/* Newsletter Banner */}
      <div className="bg-[#414B30] py-12 px-4 border-b border-[#606B45]/30">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="text-center md:text-left">
            <Badge
              variant="primary"
              size="sm"
              className="uppercase tracking-widest bg-[#606B45]/60 border-transparent text-[#EAE6D8] mb-2"
            >
              Join the Club
            </Badge>
            <h3 className="text-2xl font-semibold text-white">Stay in the loop</h3>
            <p className="text-[#EAE6D8]/80 text-sm mt-1">
              New arrivals, exclusive member drops and timeless styling notes.
            </p>
          </div>

          <form
            onSubmit={handleSubscribe}
            className="flex flex-col sm:flex-row gap-2.5 w-full md:w-auto md:min-w-[380px]"
          >
            <Input
              type="email"
              required
              size="lg"
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              wrapperClassName="flex-1"
              className="bg-[#292D22] border-[#606B45]/40 text-[#EAE6D8] placeholder-[#858E69] focus:bg-[#292D22] focus:border-[#858E69] focus:ring-[#858E69]/30"
            />
            <Button
              type="submit"
              size="lg"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              className="hover:bg-[#858E69]"
            >
              Subscribe
            </Button>
          </form>
        </div>
      </div>

      {/* Main Footer Grid */}
      <Container className="py-14">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Brand */}
          <div>
            <Link href="/" className="flex items-center gap-2.5 mb-4 group">
              <div className="w-8 h-8 bg-[#606B45] rounded-xl flex items-center justify-center">
                <Leaf className="w-4 h-4 text-white" />
              </div>
              <span className="font-heading text-white font-semibold text-xl">
                Mayur<span className="text-[#858E69]"> Poshak</span>
              </span>
            </Link>
            <p className="text-[#EAE6D8]/70 text-sm leading-relaxed mb-5">
              Thoughtfully crafted menswear and everyday essentials built with natural fabrics, tailored silhouettes and enduring quality.
            </p>
            <div className="flex gap-2.5">
              {[
                { Icon: FaInstagram, isReactIcon: true, label: "Instagram" },
                { Icon: FaTwitter, isReactIcon: true, label: "Twitter" },
                { Icon: Share2, isReactIcon: false, label: "Share" },
              ].map(({ Icon, isReactIcon, label }) => (
                <a
                  key={label}
                  href="#"
                  aria-label={label}
                  className="w-9 h-9 rounded-xl border border-[#414B30] bg-[#414B30]/40 flex items-center justify-center text-[#EAE6D8]/70 hover:text-white hover:border-[#606B45] hover:bg-[#606B45] transition-all"
                >
                  {isReactIcon ? <Icon size={15} /> : <Icon className="w-4 h-4" />}
                </a>
              ))}
            </div>
          </div>

          {/* Shop */}
          <div>
            <h4 className="text-white font-semibold mb-4 tracking-wider text-xs uppercase">
              Shop
            </h4>
            <ul className="space-y-2.5 text-sm text-[#EAE6D8]/70">
              {[
                { label: "All Products", href: "/products" },
                { label: "Outerwear", href: "/products?category=Outerwear" },
                { label: "Tops", href: "/products?category=Tops" },
                { label: "Bottoms", href: "/products?category=Bottoms" },
                { label: "Accessories", href: "/products?category=Accessories" },
                { label: "Footwear", href: "/products?category=Footwear" },
              ].map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="hover:text-white transition-colors"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Help */}
          <div>
            <h4 className="text-white font-semibold mb-4 tracking-wider text-xs uppercase">
              Customer Care
            </h4>
            <ul className="space-y-2.5 text-sm text-[#EAE6D8]/70">
              {[
                { label: "Shopping Bag", href: "/cart" },
                { label: "Express Checkout", href: "/checkout" },
                { label: "Sign In", href: "/login" },
                { label: "Create Account", href: "/register" },
                { label: "Shipping & Returns", href: "/#about" },
              ].map((item) => (
                <li key={item.label}>
                  <Link href={item.href} className="hover:text-white transition-colors">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-white font-semibold mb-4 tracking-wider text-xs uppercase">
              Contact
            </h4>
            <ul className="space-y-3 text-sm text-[#EAE6D8]/70">
              <li className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#858E69] mt-0.5 shrink-0" />
                <span>42 Evergreen Ave, Portland, OR 97201</span>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="w-4 h-4 text-[#858E69] shrink-0" />
                <span>+1 (503) 555 0192</span>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="w-4 h-4 text-[#858E69] shrink-0" />
                <span>hello@mayurposhak.com</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-12 pt-6 border-t border-[#414B30] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#858E69]">
          <p>© 2026 Mayur Poshak. All rights reserved.</p>
          <div className="flex gap-5">
            <a href="#" className="hover:text-[#EAE6D8] transition-colors">
              Privacy Policy
            </a>
            <a href="#" className="hover:text-[#EAE6D8] transition-colors">
              Terms of Service
            </a>
            <a href="#" className="hover:text-[#EAE6D8] transition-colors">
              Cookie Settings
            </a>
          </div>
        </div>
      </Container>
    </footer>
  );
}
