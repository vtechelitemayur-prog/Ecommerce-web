"use client";

import { useState } from "react";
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
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, user } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    const result = await login(email, password);
    setIsSubmitting(false);

    if (result.success) {
      setIsSubmitted(true);
    } else {
      setErrorMessage(result.error || "Invalid credentials");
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
            Welcome Back
          </h1>
          <p className="text-xs text-[#77796D]">
            Sign in to access your orders, saved wishlist & rewards
          </p>
        </div>

        {errorMessage && (
          <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-red-800 text-xs animate-fade-in">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{errorMessage}</span>
          </div>
        )}

        {isSubmitted || (isAuthenticated && !isSubmitting) ? (
          <div className="text-center py-6 animate-fade-in">
            <div className="w-14 h-14 bg-[#F7F5EC] border border-[#EAE6D8] text-[#606B45] rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-semibold text-[#292D22] mb-1.5 font-heading">
              Signed in successfully
            </h2>
            <p className="text-xs text-[#77796D] mb-6">
              Welcome back,{" "}
              <strong className="text-[#292D22]">{user?.name}</strong>. Your
              session is active.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Link
                href="/profile"
                className="mp-btn-primary px-6 py-2.5 text-xs text-center"
              >
                View Account Profile
              </Link>
              <Link
                href="/products"
                className="mp-btn-outline px-6 py-2.5 text-xs text-center"
              >
                Continue Shopping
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
                "Sign In"
              )}
            </button>

            <p className="text-center text-xs text-[#77796D] pt-5 border-t border-[#EAE6D8] mt-6">
              Don&apos;t have an account?{" "}
              <Link
                href="/register"
                className="text-[#606B45] font-semibold hover:underline"
              >
                Create one here
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
