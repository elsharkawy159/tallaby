import { useTranslations } from "next-intl";
import { Card } from "@/components/ui";
import { Avatar } from "@/components/ui/avatar";

const SHOWN_SKILLS = 6;

/** The freelancer as others see them beside a service and at the top of their profile. */
export function FreelancerCard({ name, jobTitle, place, available, bio, skills, photo }: { name: string; jobTitle: string; place: string; available: boolean; bio: string; skills: string[]; photo: string | null }) {
  const t = useTranslations("fields");
  const tPublic = useTranslations("public");
  return (
    <Card className="flex flex-col items-center gap-3 p-5 text-center">
      <Avatar name={name} src={photo} size={84} />
      <div className="w-full min-w-0">
        <b className="block text-base font-bold break-words text-(--s-ink)">{name || t("name")}</b>
        <span className="block text-[13px] break-words text-(--s-muted)">{jobTitle || t("jobTitle")}</span>
        <span className="block text-xs text-(--s-subtle)">{place}</span>
        {!available && <span className="mt-1.5 inline-flex h-6 items-center rounded-full bg-(--s-fill) px-2.5 text-xs font-semibold text-(--s-muted)">{tPublic("busy")}</span>}
      </div>
      {bio && <p className="line-clamp-4 w-full text-[13px] leading-[1.8] break-words whitespace-pre-line text-(--s-body)">{bio}</p>}
      {skills.length > 0 && (
        <ul className="flex max-w-full flex-wrap justify-center gap-1.5">
          {skills.slice(0, SHOWN_SKILLS).map((skill) => (
            <li key={skill} className="max-w-full truncate rounded-full bg-(--s-fill) px-2.5 py-1 text-xs text-(--s-muted)">
              {skill}
            </li>
          ))}
          {skills.length > SHOWN_SKILLS && <li className="px-1 py-1 text-xs text-(--s-subtle)">+{skills.length - SHOWN_SKILLS}</li>}
        </ul>
      )}
    </Card>
  );
}
