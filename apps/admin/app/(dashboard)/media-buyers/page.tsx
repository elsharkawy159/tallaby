import { redirect } from "next/navigation";

export const instant = true;

/** Media buyers became one kind of freelancer (ROADMAP.md F-182). Kept so old links still work. */
export default function MediaBuyersPage() {
  redirect("/freelancers");
}
