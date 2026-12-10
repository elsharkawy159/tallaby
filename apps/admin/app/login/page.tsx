import { Suspense } from "react";
import { LoginForm } from "./login.client";
import { ResetSuccessToast } from "./reset-toast.client";

export const instant = true;

/** The whole form is static; only the `?reset=true` toast reads the request. */
export default function LoginPage() {
  return (
    <>
      <LoginForm />
      <Suspense fallback={null}>
        <ResetSuccessToast />
      </Suspense>
    </>
  );
}
