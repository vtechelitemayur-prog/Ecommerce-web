"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Lock,
  Mail,
  Leaf,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldAlert,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, user, isAdmin, isLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isAdminAccountError, setIsAdminAccountError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  // If already authenticated: redirect admins to /admin/products, customers to /
  useEffect(() => {
    if (!isLoading && isAuthenticated && user) {
      if (isAdmin) {
        router.push("/admin/products");
      }
    }
  }, [isLoading, isAuthenticated, isAdmin, user, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setIsAdminAccountError(false);
    setIsSubmitting(true);

    const result = await login(email, password, { portal: "customer" });
    setIsSubmitting(false);

    if (result.success) {
      setIsSubmitted(true);
      // Redirect customers to home page
      setTimeout(() => {
        router.push("/");
      }, 1200);
    } else {
      setErrorMessage(result.error || "Invalid credentials");
      if (result.isAdminAccount) {
        setIsAdminAccountError(true);
      }
    }
  };

  return (
    <div className="min-h-[85vh] bg-[#F7F5EC] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#EAE6D8] p-8 sm:p-10 shadow-sm">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-[#77796D] hover:text-[#292D22] transition-colors mb-6 font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Store
        </Link>

        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="w-11 h-11 bg-[#606B45] rounded-2xl flex items-center justify-center mx-auto mb-3.5 shadow-xs">
            <Leaf className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-2xl font-semibold text-[#292D22] mb-1 font-heading">
            Customer Sign In
          </h1>
          <p className="text-xs text-[#77796D]">
            Sign in to access your orders, saved wishlist & member rewards
          </p>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            className={`mb-5 p-3.5 rounded-xl border text-xs animate-fade-in ${
              isAdminAccountError
                ? "bg-amber-50 border-amber-200 text-amber-900"
                : "bg-red-50 border-red-200 text-red-800"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {isAdminAccountError ? (
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              )}
              <div className="space-y-2 flex-1">
                <span>{errorMessage}</span>
                {isAdminAccountError && (
                  <div>
                    <Link
                      href="/admin/login"
                      className="inline-flex items-center gap-1 font-semibold text-[#414B30] underline hover:text-[#292D22] pt-1"
                    >
                      Go to Admin Portal Login <ArrowRight className="w-3 h-3" />
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {isSubmitted || (isAuthenticated && !isAdmin && !isSubmitting) ? (
          <div className="text-center py-6 animate-fade-in">
            <div className="w-14 h-14 bg-[#F7F5EC] border border-[#EAE6D8] text-[#606B45] rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-semibold text-[#292D22] mb-1.5 font-heading">
              Signed in successfully
            </h2>
            <p className="text-xs text-[#77796D] mb-6">
              Welcome back,{" "}
              <strong className="text-[#292D22]">{user?.name}</strong>. Redirecting to store...
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Link
                href="/"
                className="mp-btn-primary px-6 py-2.5 text-xs text-center"
              >
                Go to Storefront
              </Link>
              <Link
                href="/profile"
                className="mp-btn-outline px-6 py-2.5 text-xs text-center"
              >
                View Account Profile
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#292D22] mb-1.5">
                Email address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#77796D] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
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
              className="mp-btn-primary w-full py-3.5 text-sm shadow-xs mt-2 flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Signing In...
                </>
              ) : (
                "Sign In to Store"
              )}
            </button>

            <div className="pt-4 border-t border-[#EAE6D8] mt-6 flex flex-col gap-2.5 text-center text-xs text-[#77796D]">
              <p>
                Don&apos;t have an account?{" "}
                <Link
                  href="/register"
                  className="text-[#606B45] font-semibold hover:underline"
                >
                  Create customer account
                </Link>
              </p>
              <p className="text-[11px] text-[#858E69]">
                Are you a store manager?{" "}
                <Link
                  href="/admin/login"
                  className="font-semibold underline hover:text-[#414B30]"
                >
                  Admin Portal Login
                </Link>
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
