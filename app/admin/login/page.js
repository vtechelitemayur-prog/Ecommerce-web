"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Lock,
  Mail,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldAlert,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export default function AdminLoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, user, isAdmin, isLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isCustomerAccountError, setIsCustomerAccountError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  // If already authenticated as Admin, redirect immediately to /admin/products
  useEffect(() => {
    if (!isLoading && isAuthenticated && isAdmin) {
      router.push("/admin/products");
    }
  }, [isLoading, isAuthenticated, isAdmin, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setIsCustomerAccountError(false);
    setIsSubmitting(true);

    const result = await login(email, password, { portal: "admin" });
    setIsSubmitting(false);

    if (result.success) {
      setIsSubmitted(true);
      // Admin successfully signed in, redirect directly to /admin/products
      setTimeout(() => {
        router.push("/admin/products");
      }, 1000);
    } else {
      setErrorMessage(result.error || "Authentication failed");
      if (result.isCustomerAccount) {
        setIsCustomerAccountError(true);
      }
    }
  };

  return (
    <div className="min-h-[85vh] bg-[#F7F5EC] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#EAE6D8] p-8 sm:p-10 shadow-md">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-[#77796D] hover:text-[#292D22] transition-colors mb-6 font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Storefront
        </Link>

        {/* Brand Admin Header */}
        <div className="text-center mb-8">
          <div className="w-12 h-12 bg-[#414B30] rounded-2xl flex items-center justify-center mx-auto mb-3.5 shadow-sm">
            <ShieldCheck className="w-6 h-6 text-white" />
          </div>
          <span className="inline-block text-[10px] uppercase font-bold tracking-widest text-[#606B45] bg-[#F7F5EC] border border-[#EAE6D8] px-2.5 py-0.5 rounded-full mb-1.5">
            Staff & Manager Access
          </span>
          <h1 className="text-2xl font-semibold text-[#292D22] mb-1 font-heading">
            Admin Portal Login
          </h1>
          <p className="text-xs text-[#77796D]">
            Sign in with authorized administrator credentials to manage catalog & inventory
          </p>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            className={`mb-5 p-3.5 rounded-xl border text-xs animate-fade-in ${
              isCustomerAccountError
                ? "bg-amber-50 border-amber-200 text-amber-900"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {isCustomerAccountError ? (
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              )}
              <div className="space-y-2 flex-1">
                <span>{errorMessage}</span>
                {isCustomerAccountError && (
                  <div>
                    <Link
                      href="/login"
                      className="inline-flex items-center gap-1 font-semibold text-[#414B30] underline hover:text-[#292D22] pt-1"
                    >
                      Go to Customer Storefront Sign In <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {isSubmitted || (isAuthenticated && isAdmin && !isSubmitting) ? (
          <div className="text-center py-6 animate-fade-in space-y-4">
            <div className="w-14 h-14 bg-[#F7F5EC] border border-[#EAE6D8] text-[#606B45] rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-[#292D22] mb-1 font-heading">
                Admin Verified
              </h2>
              <p className="text-xs text-[#77796D]">
                Welcome, <strong className="text-[#292D22]">{user?.name}</strong>. Accessing Product Management...
              </p>
            </div>
            <Link
              href="/admin/products"
              className="mp-btn-primary inline-flex items-center gap-1.5 px-6 py-2.5 text-xs font-semibold"
            >
              Open Product Manager <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                Admin Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#77796D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@mayurposhak.com"
                  className="mp-input pl-10 pr-4 py-3"
                  disabled={isSubmitting}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="block text-xs font-medium text-[#292D22]">
                  Password
                </label>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#77796D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mp-input pl-10 pr-10 py-3"
                  disabled={isSubmitting}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#77796D] hover:text-[#292D22] p-1"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3.5 text-sm font-semibold rounded-xl bg-[#414B30] hover:bg-[#292D22] text-white shadow-xs mt-2 flex items-center justify-center gap-2 transition-colors"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Authenticating Admin...
                </>
              ) : (
                "Sign In to Admin Portal"
              )}
            </button>

            <div className="pt-4 border-t border-[#EAE6D8] mt-6 text-center text-xs text-[#77796D]">
              <p>
                Not an administrator?{" "}
                <Link
                  href="/login"
                  className="text-[#606B45] font-semibold hover:underline"
                >
                  Customer Storefront Login
                </Link>
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
