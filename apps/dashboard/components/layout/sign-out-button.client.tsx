"use client";

import { useTransition } from "@/hooks/use-transition";
import { Button } from "@workspace/ui/components/button";
import { logoutWithDevice } from "@/lib/auth/logout-with-device.client";

/** A sign-out button that first turns off this device's phone alerts (logoutWithDevice). */
export function SignOutButton({ label }: { label: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      className="w-full"
      disabled={pending}
      aria-busy={pending || undefined}
      onClick={() => startTransition(() => logoutWithDevice())}
    >
      {label}
    </Button>
  );
}
