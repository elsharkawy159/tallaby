import type { OwnFreelancer } from "@workspace/lib/freelancers/server";

type StepKey = "photo" | "jobTitle" | "bio" | "skills" | "whatsapp" | "service" | "work";

/** What a complete profile has, and where to add each missing part. */
export function profileSteps(
  freelancer: Pick<OwnFreelancer, "photoPath" | "jobTitle" | "bio" | "skills" | "whatsapp">,
  counts: { services: number; works: number },
): { key: StepKey; href: string; done: boolean }[] {
  return [
    { key: "photo", href: "/dashboard/profile", done: Boolean(freelancer.photoPath) },
    { key: "jobTitle", href: "/dashboard/profile", done: Boolean(freelancer.jobTitle.trim()) },
    { key: "bio", href: "/dashboard/profile", done: Boolean(freelancer.bio.trim()) },
    { key: "skills", href: "/dashboard/profile", done: freelancer.skills.length > 0 },
    { key: "whatsapp", href: "/dashboard/profile", done: Boolean(freelancer.whatsapp) },
    { key: "service", href: "/dashboard/services/new", done: counts.services > 0 },
    { key: "work", href: "/dashboard/portfolio/new", done: counts.works > 0 },
  ];
}
