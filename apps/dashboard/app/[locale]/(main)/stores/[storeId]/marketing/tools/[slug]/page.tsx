import { BuiltInPage } from "../../built-in-page";

export const instant = true;

/** Marketing › Marketing tools › <tool> (F-193). */
export default function ToolSettingsPage({ params }: { params: Promise<{ storeId: string; slug: string }> }) {
  return <BuiltInPage params={params} area="tools" />;
}
