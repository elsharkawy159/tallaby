import {
  MEDIA_BUYER_LINK_KEYS,
  mediaBuyerProfileInputSchema,
  type MediaBuyerChargeModel,
  type MediaBuyerLinkKey,
  type MediaBuyerPlatform,
  type OwnMediaBuyerProfile,
} from "@workspace/lib/media-buyers";

/** What the form holds: text fields stay strings until they are checked. */
export type MediaBuyerFormValues = {
  displayName: string;
  photoPath: string | null;
  yearsExperience: string;
  about: string;
  chargeModel: MediaBuyerChargeModel;
  email: string;
  phone: string;
  links: Record<MediaBuyerLinkKey, string>;
  platforms: MediaBuyerPlatform[];
};

export type MediaBuyerFieldKey = "displayName" | "yearsExperience" | "about" | "email" | "phone" | "links" | "platforms" | "chargeModel";

const emptyLinks = (): Record<MediaBuyerLinkKey, string> =>
  Object.fromEntries(MEDIA_BUYER_LINK_KEYS.map((key) => [key, ""])) as Record<MediaBuyerLinkKey, string>;

/** A new profile (prefilled email) or the saved one. */
export function formFromProfile(profile: OwnMediaBuyerProfile | null, sessionEmail: string): MediaBuyerFormValues {
  if (!profile) {
    return {
      displayName: "",
      photoPath: null,
      yearsExperience: "",
      about: "",
      chargeModel: "fixed",
      email: sessionEmail,
      phone: "",
      links: emptyLinks(),
      platforms: [],
    };
  }
  return {
    displayName: profile.displayName,
    photoPath: profile.photoPath,
    yearsExperience: String(profile.yearsExperience),
    about: profile.about,
    chargeModel: profile.chargeModel,
    email: profile.email,
    phone: profile.phone,
    links: { ...emptyLinks(), ...profile.links },
    platforms: [...profile.platforms],
  };
}

/** The object sent to the server action (the server validates it again). */
export function formToInput(values: MediaBuyerFormValues): Record<string, unknown> {
  const years = values.yearsExperience.trim();
  return {
    displayName: values.displayName,
    photoPath: values.photoPath,
    yearsExperience: /^\d{1,3}$/.test(years) ? Number(years) : -1,
    about: values.about,
    chargeModel: values.chargeModel,
    email: values.email,
    phone: values.phone,
    links: Object.fromEntries(Object.entries(values.links).filter(([, value]) => value.trim() !== "")),
    platforms: values.platforms,
  };
}

/** The fields that fail the shared schema, or an empty list when the form is valid. */
export function invalidFields(values: MediaBuyerFormValues): MediaBuyerFieldKey[] {
  const parsed = mediaBuyerProfileInputSchema.safeParse(formToInput(values));
  if (parsed.success) return [];
  const keys = new Set<MediaBuyerFieldKey>();
  for (const issue of parsed.error.issues) keys.add(issue.path[0] as MediaBuyerFieldKey);
  return [...keys];
}

/** Where the sign-in callback sends the buyer back to: the page in their language. */
export function mediaBuyersReturnPath(locale: unknown): string {
  return locale === "en" ? "/en/media-buyers" : "/media-buyers";
}

export const MEDIA_BUYER_AUTH_ERROR_PARAM = "auth_error";
