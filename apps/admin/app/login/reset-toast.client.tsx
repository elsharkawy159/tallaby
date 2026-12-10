"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";

/**
 * Shows the "password reset" toast when the admin comes back from the reset
 * email (`?reset=true`). Its own component under <Suspense>, so reading the
 * query string never keeps the login form out of the static shell.
 */
export function ResetSuccessToast() {
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams.get("reset") === "true") {
      toast.success(
        "Password reset successful! You can now sign in with your new password."
      );
    }
  }, [searchParams]);

  return null;
}
