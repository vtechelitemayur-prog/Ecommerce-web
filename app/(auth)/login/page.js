"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Mail, Leaf } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getAdminLandingRoute } from "@/lib/admin-permissions";
import { getSafeRedirectPath } from "@/utils/safe-redirect";
import { Alert, Button, Card, FormField, Input } from "@/components/ui";
import { PasswordInput } from "@/components/forms";

export default function LoginPage() {
  const router = useRouter();
  const { login, isAuthenticated, user, isLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [redirectPath, setRedirectPath] = useState("/");

  useEffect(() => {
    const requestedPath = new URLSearchParams(window.location.search).get(
      "redirect",
    );
    setRedirectPath(getSafeRedirectPath(requestedPath));
  }, []);

  // Resolve the post-sign-in destination from the account role. Staff are sent
  // to an admin page they are allowed to open; customers continue to the store.
  const resolveDestination = (account) => {
    if (account?.role === "admin") {
      if (redirectPath.startsWith("/admin")) return redirectPath;
      return getAdminLandingRoute(account) || "/admin";
    } 
    return redirectPath;
  };

  // Keep already-authenticated users out of the sign-in form.
  useEffect(() => {
    if (isLoading || !isAuthenticated || !user) return;
    const destination =
      user.role === "admin"
        ? redirectPath.startsWith("/admin")
          ? redirectPath
          : getAdminLandingRoute(user) || "/admin"
        : redirectPath;
    router.replace(destination);
  }, [isLoading, isAuthenticated, user, redirectPath, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    const result = await login(email, password);
    setIsSubmitting(false);

    if (result.success) {
      router.replace(resolveDestination(result.user));
    } else {
      setErrorMessage(result.error || "Invalid credentials");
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
            Sign In
          </h1>
          <p className="text-xs text-[#77796D]">
            Sign in to access your account — customers and staff use the same login
          </p>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <Alert variant="error" className="mb-5">
            {errorMessage}
          </Alert>
        )}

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
            {isSubmitting ? "Signing In..." : "Sign In"}
          </Button>

          <div className="pt-4 border-t border-[#EAE6D8] mt-6 text-center text-xs text-[#77796D]">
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
                Create account
              </Link>
            </p>
          </div>
        </form>
      </Card>
    </div>
  );
}
