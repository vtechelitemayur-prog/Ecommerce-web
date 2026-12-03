"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Alert, Button, Card, FormField } from "@/components/ui";
import { PasswordInput } from "@/components/forms";

export default function AdminChangePasswordClient() {
  const router = useRouter();
  const { authFetch, restoreSession } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const response = await authFetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.error || "Could not update password");
      }

      await restoreSession();
      router.replace("/admin");
      router.refresh();
    } catch (submitError) {
      setError(submitError.message || "Could not update password");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F7F5EC] flex items-center justify-center px-4 py-10">
      <Card padding="lg" radius="xl" className="w-full max-w-md shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#606B45]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Staff account setup
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-[#292D22] font-heading">
              Set a new password
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-[#77796D]">
              Your temporary password can only be used to sign in once. Choose a
              new password with at least 12 characters to continue.
            </p>
          </div>

          {error && <Alert variant="error">{error}</Alert>}

          <FormField
            label="Temporary password"
            htmlFor="admin-temp-password"
            required
          >
            <PasswordInput
              id="admin-temp-password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
            />
          </FormField>

          <FormField
            label="New password"
            htmlFor="admin-new-password"
            required
            hint="Use 12 to 128 characters."
          >
            <PasswordInput
              id="admin-new-password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
            />
          </FormField>

          <Button
            type="submit"
            variant="dark"
            size="lg"
            fullWidth
            loading={isSubmitting}
          >
            Update password
          </Button>
        </form>
      </Card>
    </main>
  );
}
