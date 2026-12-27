"use client";

import { useState } from "react";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export function PasswordDialog({
  username,
  onDone,
  onClose,
}: {
  username: string;
  onDone: () => void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);

  return (
    <Dialog
      open
      onOpenChange={(open) => (open || busy ? undefined : onClose())}
    >
      <DialogContent>
        <div className="overflow-y-auto px-5 pb-6 pt-5 sm:px-6">
          <ChangePasswordForm
            username={username}
            submitLabel="Simpan password"
            onBusyChange={setBusy}
            onDone={onDone}
          >
            <div>
              <DialogTitle className="pr-10 text-2xl font-bold tracking-tight">
                Ganti password
              </DialogTitle>
              <p className="mt-1">
                Perangkat lain yang memakai akun ini akan langsung keluar.
              </p>
            </div>
          </ChangePasswordForm>
        </div>
      </DialogContent>
    </Dialog>
  );
}
