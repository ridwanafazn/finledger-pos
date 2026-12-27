"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PasswordField({
  id = "password",
  label = "Password",
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <div className="relative">
        <Input
          id={id}
          name={id}
          type={visible ? "text" : "password"}
          required
          className="pr-13"
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={`Tampilkan ${label.toLowerCase()}`}
          aria-pressed={visible}
          className="absolute right-0.5 top-0.5 grid size-11 place-items-center rounded-md transition-colors duration-150 hover:bg-surface-muted"
        >
          <Icon aria-hidden="true" className="size-5" />
        </button>
      </div>
    </div>
  );
}
