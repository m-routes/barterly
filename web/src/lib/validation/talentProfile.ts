import { z } from "zod";

import type { Language, TalentProfile, TalentType } from "@/lib/api/types";
import { LANGUAGE_LABELS } from "@/lib/vendor/labels";

import { choice } from "./vendorProfile";

/** Typed as Record<TalentType, …>, so a type added to the API fails `tsc` until it's here. */
export const TALENT_TYPE_LABELS: Record<TalentType, string> = {
  artist: "Artist / muralist",
  photo_video: "Photographer / videographer",
  content_creator: "Content creator / social media",
  musician: "Musician / performer",
  wellness: "Yoga / wellness",
  culinary: "Chef / barista",
  hospitality: "Hospitality / front desk",
  teacher: "Teacher / workshop host",
  tech: "Tech / design",
  outdoor: "Outdoor / trek guide",
  other: "Other",
};

export const TALENT_TYPES = Object.keys(TALENT_TYPE_LABELS) as [TalentType, ...TalentType[]];
export const LANGUAGES = Object.keys(LANGUAGE_LABELS) as [Language, ...Language[]];

/** Limits the API enforces (apps/profiles/constants.py). */
export const MAX_SKILLS = 15;
export const MAX_LANGUAGES = 10;
export const MIN_AGE_YEARS = 18;

const required = (label: string, max: number) =>
  z.string().trim().min(1, `Enter ${label}.`).max(max, `Keep this under ${max} characters.`);

/** Whether someone born on `isoDate` is at least 18 on `today`. */
export function isAdult(isoDate: string, today: Date = new Date()): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const born = new Date(Date.UTC(year, month - 1, day));
  if (born.getUTCMonth() !== month - 1 || born.getUTCDate() !== day) return false;
  let age = today.getUTCFullYear() - year;
  const beforeBirthday =
    today.getUTCMonth() < month - 1 ||
    (today.getUTCMonth() === month - 1 && today.getUTCDate() < day);
  if (beforeBirthday) age -= 1;
  return age >= MIN_AGE_YEARS && age < 120;
}

export const talentProfileSchema = z.object({
  display_name: required("the name hosts will see", 120),
  talent_type: choice(TALENT_TYPES, "Choose what you do."),
  bio: required("a few lines about you and your work", 2000),
  skills: z
    .array(z.string())
    .min(1, "Pick at least one skill.")
    .max(MAX_SKILLS, `Pick up to ${MAX_SKILLS} skills.`),
  languages: z
    .array(z.enum(LANGUAGES))
    .min(1, "Pick at least one language you speak.")
    .max(MAX_LANGUAGES, `Pick up to ${MAX_LANGUAGES} languages.`),
  home_city: required("your home city", 80),
  date_of_birth: z
    .string()
    .trim()
    .min(1, "Enter your date of birth.")
    .refine((v) => isAdult(v), `You need to be at least ${MIN_AGE_YEARS} to use Barterly.`),
  emergency_contact_name: required("an emergency contact's name", 80),
  // The API reads numbers without a country code as Indian and checks they're real.
  emergency_contact_phone: z
    .string()
    .trim()
    .min(1, "Enter your emergency contact's phone number.")
    .refine((v) => /^\+?[0-9 ()-]{7,20}$/.test(v), "Enter a valid phone number."),
  instagram_handle: z
    .string()
    .trim()
    .transform((v) => v.replace(/^@/, ""))
    .refine((v) => v === "" || /^[A-Za-z0-9._]{1,30}$/.test(v), {
      message: "Use letters, numbers, dots and underscores, without the @.",
    }),
});

export type TalentProfileValues = z.input<typeof talentProfileSchema>;
export type TalentProfilePayload = z.output<typeof talentProfileSchema>;

export const TALENT_FIELDS = [
  "display_name",
  "talent_type",
  "bio",
  "skills",
  "languages",
  "home_city",
  "date_of_birth",
  "emergency_contact_name",
  "emergency_contact_phone",
  "instagram_handle",
] as const satisfies ReadonlyArray<keyof TalentProfileValues>;

export function talentFormDefaults(profile?: Partial<TalentProfile> | null): TalentProfileValues {
  return {
    display_name: profile?.display_name ?? "",
    talent_type: profile?.talent_type ?? "",
    bio: profile?.bio ?? "",
    skills: profile?.skills ?? [],
    languages: profile?.languages ?? [],
    home_city: profile?.home_city ?? "",
    date_of_birth: profile?.date_of_birth ?? "",
    emergency_contact_name: profile?.emergency_contact_name ?? "",
    emergency_contact_phone: profile?.emergency_contact_phone ?? "",
    instagram_handle: profile?.instagram_handle ?? "",
  };
}
