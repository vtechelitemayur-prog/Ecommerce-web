"use client";

import { useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Input } from "@/components/ui/Input";

/**
 * Standardized password input with leading lock icon and accessible visibility toggle.
 */
export function PasswordInput({
  showLeadingIcon = true,
  size = "md",
  ...props
}) {
  const [visible, setVisible] = useState(false);

  return (
    <Input
      type={visible ? "text" : "password"}
      size={size}
      leftIcon={
        showLeadingIcon ? <Lock className="w-4 h-4 text-[#77796D]" /> : null
      }
      rightSlot={
        <button
          type="button"
          onClick={() => setVisible((prev) => !prev)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="p-1 rounded-lg text-[#77796D] hover:text-[#292D22] hover:bg-[#F7F5EC] transition-colors"
        >
          {visible ? (
            <EyeOff className="w-4 h-4" />
          ) : (
            <Eye className="w-4 h-4" />
          )}
        </button>
      }
      {...props}
    />
  );
}

export default PasswordInput;
