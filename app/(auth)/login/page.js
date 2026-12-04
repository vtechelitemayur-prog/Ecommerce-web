"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Mail,
  Leaf,
  CheckCircle2,
  ShieldAlert,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getAdminLandingRoute } from "@/lib/admin-permissions";
import { getSafeRedirectPath } from "@/utils/safe-redirect";
import { Alert, Button, Card, FormField, Input } from "@/components/ui";
import { PasswordInput } from "@/components/forms";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, user, isAdmin, isLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isAdminAccountError, setIsAdminAccountError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [redirectPath, setRedirectPath] = useState("/");

  useEffect(() => {
    const requestedPath = new URLSearchParams(window.location.search).get(
      "redirect",
    );
    setRedirectPath(getSafeRedirectPath(requestedPath));
  }, []);

  // If already authenticated: redirect staff to an allowed admin page.
  useEffect(() => {
    if (!isLoading && isAuthenticated && user) {
      if (isAdmin) {
        router.replace(getAdminLandingRoute(user) || "/admin");
      } else if (redirectPath !== "/") {
        router.replace(redirectPath);
      }
    }
  }, [isLoading, isAuthenticated, isAdmin, user, redirectPath, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setIsAdminAccountError(false);
    setIsSubmitting(true);

    const result = await login(email, password, { portal: "customer" });
    setIsSubmitting(false);

    if (result.success) {
      setIsSubmitted(true);
      setTimeout(() => {
        router.replace(redirectPath);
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
      <Card radius="xl" padding="lg" className="w-full max-w-md sm:p-10 shadow-sm">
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
          <Alert
            variant={isAdminAccountError ? "warning" : "error"}
            className="mb-5"
            icon={
              isAdminAccountError ? (
                <ShieldAlert className="w-4 h-4" />
              ) : undefined
            }
            action={
              isAdminAccountError ? (
                <Link
                  href="/admin/login"
                  className="inline-flex items-center gap-1 font-semibold text-[#414B30] underline hover:text-[#292D22]"
                >
                  Go to Admin Portal Login <ArrowRight className="w-3 h-3" />
                </Link>
              ) : null
            }
          >
            {errorMessage}
          </Alert>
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
              <Button href="/" size="sm">
                Go to Storefront
              </Button>
              <Button href="/profile" variant="outline" size="sm">
                View Account Profile
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Email address" htmlFor="login-email" required>
              <Input
                id="login-email"
                type="email"
                required
                size="lg"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                leftIcon={<Mail className="w-4 h-4" />}
                disabled={isSubmitting}
              />
            </FormField>

            <FormField label="Password" htmlFor="login-password" required>
              <PasswordInput
                id="login-password"
                required
                size="lg"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                disabled={isSubmitting}
              />
            </FormField>

            <Button
              type="submit"
              fullWidth
              size="lg"
              loading={isSubmitting}
              className="mt-2"
            >
              {isSubmitting ? "Signing In..." : "Sign In to Store"}
            </Button>

            <div className="pt-4 border-t border-[#EAE6D8] mt-6 flex flex-col gap-2.5 text-center text-xs text-[#77796D]">
              <p>
                Don&apos;t have an account?{" "}
                <Link
                  href={
                    redirectPath === "/"
                      ? "/register"
                      : `/register?redirect=${encodeURIComponent(redirectPath)}`
                  }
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
      </Card>
    </div>
  );
}
