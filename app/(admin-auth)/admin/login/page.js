"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Mail,
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getAdminLandingRoute } from "@/lib/admin-permissions";
import { Alert, Badge, Button, Card, FormField, Input } from "@/components/ui";
import { LoadingState } from "@/components/feedback";
import { PasswordInput } from "@/components/forms";

export default function AdminLoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, isAdmin, isLoading, user } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isCustomerAccountError, setIsCustomerAccountError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Keep authenticated users out of the admin login form.
  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      router.replace(isAdmin ? getAdminLandingRoute(user) || "/admin" : "/");
    }
  }, [isLoading, isAuthenticated, isAdmin, router, user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setIsCustomerAccountError(false);
    setIsSubmitting(true);

    const result = await login(email, password, { portal: "admin" });
    setIsSubmitting(false);

    if (result.success) {
      router.replace(getAdminLandingRoute(result.user) || "/admin");
    } else {
      setErrorMessage(result.error || "Authentication failed");
      if (result.isCustomerAccount) {
        setIsCustomerAccountError(true);
      }
    }
  };

  if (isLoading || isAuthenticated) {
    return <LoadingState fullScreen message="" className="min-h-[85vh]" />;
  }

  return (
    <div className="min-h-[85vh] bg-[#F7F5EC] flex items-center justify-center px-4 py-12">
      <Card radius="xl" padding="lg" className="w-full max-w-md sm:p-10 shadow-md">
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
          <Badge
            variant="subtle"
            size="xs"
            className="uppercase tracking-widest text-[#606B45] mb-1.5"
          >
            Staff & Manager Access
          </Badge>
          <h1 className="text-2xl font-semibold text-[#292D22] mb-1 font-heading">
            Admin Portal Login
          </h1>
          <p className="text-xs text-[#77796D]">
            Sign in with authorized administrator credentials to manage catalog & inventory
          </p>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <Alert
            variant={isCustomerAccountError ? "warning" : "error"}
            className="mb-5"
            icon={
              isCustomerAccountError ? (
                <ShieldAlert className="w-4 h-4" />
              ) : undefined
            }
            action={
              isCustomerAccountError ? (
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1 font-semibold text-[#414B30] underline hover:text-[#292D22]"
                >
                  Go to Customer Storefront Sign In <ArrowRight className="w-3 h-3" />
                </Link>
              ) : null
            }
          >
            {errorMessage}
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField label="Admin Email Address" htmlFor="admin-login-email" required>
            <Input
              id="admin-login-email"
              type="email"
              required
              size="lg"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@mayurposhak.com"
              leftIcon={<Mail className="w-4 h-4" />}
              disabled={isSubmitting}
            />
          </FormField>

          <FormField label="Password" htmlFor="admin-login-password" required>
            <PasswordInput
              id="admin-login-password"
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
            variant="secondary"
            fullWidth
            size="lg"
            loading={isSubmitting}
            className="mt-2"
          >
            {isSubmitting ? "Authenticating Admin..." : "Sign In to Admin Portal"}
          </Button>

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
      </Card>
    </div>
  );
}
