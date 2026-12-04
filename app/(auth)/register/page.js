"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Mail,
  User,
  Leaf,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { getSafeRedirectPath } from "@/utils/safe-redirect";
import { Alert, Button, Card, FormField, Input } from "@/components/ui";
import { PasswordInput } from "@/components/forms";

export default function RegisterPage() {
  const { register } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [redirectPath, setRedirectPath] = useState("/");

  useEffect(() => {
    const requestedPath = new URLSearchParams(window.location.search).get(
      "redirect",
    );
    setRedirectPath(getSafeRedirectPath(requestedPath));
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setIsSubmitting(true);

    const result = await register(fullName, email, password);
    setIsSubmitting(false);

    if (result.success) {
      setIsSubmitted(true);
    } else {
      setErrorMessage(result.error || "Registration failed");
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
            Create Account
          </h1>
          <p className="text-xs text-[#77796D]">
            Join Mayur Poshak for early access & member perks
          </p>
        </div>

        {errorMessage && (
          <Alert variant="error" className="mb-5">
            {errorMessage}
          </Alert>
        )}

        {isSubmitted ? (
          <div className="text-center py-6 animate-fade-in">
            <div className="w-14 h-14 bg-[#F7F5EC] border border-[#EAE6D8] text-[#606B45] rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-semibold text-[#292D22] mb-1.5 font-heading">
              Account Created!
            </h2>
            <p className="text-xs text-[#77796D] mb-6">
              Welcome, <strong className="text-[#292D22]">{fullName}</strong>. Your Mayur Poshak customer profile is ready.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Button
                href={
                  redirectPath === "/"
                    ? "/login"
                    : `/login?redirect=${encodeURIComponent(redirectPath)}`
                }
                size="lg"
              >
                Sign In Now
              </Button>
              <Button href="/products" variant="outline" size="lg">
                Explore Collection
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="Full name" htmlFor="register-name" required>
              <Input
                id="register-name"
                type="text"
                required
                size="lg"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Mayur Sharma"
                leftIcon={<User className="w-4 h-4" />}
                disabled={isSubmitting}
              />
            </FormField>

            <FormField label="Email address" htmlFor="register-email" required>
              <Input
                id="register-email"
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

            <FormField label="Password" htmlFor="register-password" required>
              <PasswordInput
                id="register-password"
                required
                size="lg"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                minLength={6}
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
              {isSubmitting ? "Creating Account..." : "Create Account"}
            </Button>

            <p className="text-center text-xs text-[#77796D] pt-5 border-t border-[#EAE6D8] mt-6">
              Already have an account?{" "}
              <Link
                href="/login"
                className="text-[#606B45] font-semibold hover:underline"
              >
                Sign in
              </Link>
            </p>
          </form>
        )}
      </Card>
    </div>
  );
}
