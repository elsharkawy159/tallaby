import type { Metadata } from "next";
import { Clock, Mail, Settings } from "lucide-react";
import { LegalPage } from "@/components/marketing/legal/legal-page";
import { pageMetadata } from "@/lib/marketing/metadata.lib";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, page: "deleteAccount", path: "/delete-account" });
}

/** How a seller deletes their Tallaby account and data (Google Play's account deletion page). */
export default function DeleteAccountPage() {
  return <LegalPage doc="deleteAccount" summaryIcons={[Settings, Mail, Clock]} updated="2026-12-09" minutes={3} />;
}
