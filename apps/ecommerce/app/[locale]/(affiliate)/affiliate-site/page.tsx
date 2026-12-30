import { Suspense } from "react";
import { currentAffiliateEmail } from "./affiliate-session.server";
import { AffiliatePortal } from "./portal.data";
import { SignInForm } from "./sign-in-form.client";

/** affiliate.<root> (F-199): the sign-in form, or the signed-in affiliate's earnings. */
export default function AffiliatePage() {
  return (
    <Suspense fallback={<div className="mx-auto h-80 max-w-md animate-pulse rounded-2xl border border-(--a-line) bg-white motion-reduce:animate-none" />}>
      <AffiliateContent />
    </Suspense>
  );
}

async function AffiliateContent() {
  const email = await currentAffiliateEmail();
  return email ? <AffiliatePortal email={email} /> : <SignInForm />;
}
