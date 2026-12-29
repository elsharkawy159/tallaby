import { BuiltInPage } from "../../built-in-page";

export const instant = true;

/** Marketing › Tracking & pixels › <tool> (F-193). */
export default function TrackingToolPage({ params }: { params: Promise<{ storeId: string; slug: string }> }) {
  return <BuiltInPage params={params} area="tracking" />;
}
