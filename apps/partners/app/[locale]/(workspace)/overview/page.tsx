import { soonPage } from "@/components/shell/soon-page";

export const instant = false;

const { generateMetadata, SoonPage } = soonPage("overview");
export { generateMetadata, SoonPage as default };
