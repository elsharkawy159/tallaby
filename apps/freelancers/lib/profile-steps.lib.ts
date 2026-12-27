import type { OwnFreelancer } from "@workspace/lib/freelancers/server";

type StepKey = "photo" | "jobTitle" | "bio" | "skills" | "whatsapp" | "service" | "work";

/** What a complete profile has, and where to add each missing part. */
export function profileSteps(
  freelancer: Pick<OwnFreelancer, "photoPath" | "jobTitle" | "bio" | "skills" | "whatsapp">,
  counts: { services: number; works: number },
): { key: StepKey; href: string; done: boolean }[] {
  return [
    { key: "photo", href: "/profile", done: Boolean(freelancer.photoPath) },
    { key: "jobTitle", href: "/profile", done: Boolean(freelancer.jobTitle.trim()) },
    { key: "bio", href: "/profile", done: Boolean(freelancer.bio.trim()) },
    { key: "skills", href: "/profile", done: freelancer.skills.length > 0 },
    { key: "whatsapp", href: "/profile", done: Boolean(freelancer.whatsapp) },
    { key: "service", href: "/services/new", done: counts.services > 0 },
    { key: "work", href: "/portfolio/new", done: counts.works > 0 },
  ];
}
