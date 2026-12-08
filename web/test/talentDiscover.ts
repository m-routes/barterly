/** API objects for the talent discover and apply tests, shaped by the generated types. */
import type { components } from "@/lib/api/schema";
import type { MyVerification, TalentProfile } from "@/lib/api/types";

import { applicant } from "./fixtures";

type Schemas = components["schemas"];

export const gigCard = (overrides: Partial<Schemas["GigCard"]> = {}): Schemas["GigCard"] => ({
  id: "77777777-0000-4000-8000-000000000001",
  title: "Paint a mural in our café",
  role_template: "content_creator",
  compensation_model: "barter",
  start_date: "2027-01-05",
  end_date: "2027-02-05",
  duration_days: null,
  apply_by: null,
  slots: 2,
  hours_per_day: 4,
  days_per_week: 5,
  stay_type: "dorm_bed",
  meals: "two_meals",
  wifi: true,
  stipend_amount: null,
  stipend_period: "total",
  deliverables: [{ type: "mural", quantity: 1, notes: "The back wall" }],
  skills: ["mural-painting"],
  languages: ["en"],
  min_followers: null,
  min_stay_days: 14,
  required_verification: "none",
  published_at: "2026-12-01T10:00:00Z",
  property: {
    id: "11111111-0000-4000-8000-000000000001",
    name: "Sea Salt Homestay",
    property_type: "homestay",
    city: "Palolem",
    state: "Goa",
    women_friendly: true,
    verified: true,
    approximate_location: null,
    cover_thumb_url: null,
  },
  host_verified: true,
  distance_km: null,
  fit: {
    score: 82,
    breakdown: {
      skills: { value: 1, weight: 0.3, points: 30, neutral: false, reason: "1 of 1 skills match" },
      ratings: { value: 0.5, weight: 0.2, points: 10, neutral: true, reason: "No ratings yet" },
    },
  },
  ...overrides,
});

export const gigListing = (
  overrides: Partial<Schemas["GigListing"]> = {},
): Schemas["GigListing"] => {
  /* eslint-disable @typescript-eslint/no-unused-vars */
  const { property, fit: _fit, host_verified: _host, distance_km: _distance, ...card } = gigCard();
  /* eslint-enable @typescript-eslint/no-unused-vars */
  return {
    ...card,
    property: property.id,
    description: "Paint the back wall.\nHelp at the desk on busy evenings.",
    deliverables: [{ type: "mural", quantity: 1, notes: "The back wall" }],
    languages: ["en"],
    min_age: 18,
    screening_questions: ["Can you share a mural you've painted?"],
    ...overrides,
  };
};

export const publicProperty: Schemas["PublicProperty"] = {
  id: "11111111-0000-4000-8000-000000000001",
  name: "Sea Salt Homestay",
  property_type: "homestay",
  city: "Palolem",
  state: "Goa",
  amenities: [],
  house_rules: [],
  women_friendly: true,
  verified: true,
  approximate_location: null,
  exact_location: null,
  photos: [],
};

export const talentProfile: TalentProfile = {
  id: "t1",
  display_name: "Meera",
  bio: "Muralist from Pune.",
  talent_type: "artist",
  skills: ["mural-painting"],
  languages: ["en"],
  home_city: "Pune",
  emergency_contact_name: "Asha",
  emergency_contact_phone: "+919811112222",
  date_of_birth: "1998-04-02",
  instagram_handle: "meera.paints",
  instagram_followers: 1200,
  profile_complete: true,
  missing_fields: [],
  created_at: "2026-12-01T10:00:00Z",
  updated_at: "2026-12-01T10:00:00Z",
};

export const noBadges: MyVerification = { checks: [], badges: [], trusted_member: false };

export const idBadge: MyVerification = {
  checks: [],
  badges: [
    {
      kind: "id_verified",
      granted_at: "2026-12-01T10:00:00Z",
      grant_reason: "",
      case_id: null,
    },
  ],
  trusted_member: false,
};

export const myApplication = (
  overrides: Partial<Schemas["ApplicationListItem"]> = {},
): Schemas["ApplicationListItem"] => ({
  id: "aaaaaaaa-0000-4000-8000-000000000001",
  gig: "77777777-0000-4000-8000-000000000001",
  gig_title: "Paint a mural in our café",
  status: "applied",
  status_reason: "",
  proposed_start: "2027-01-05",
  proposed_end: "2027-01-19",
  applicant: applicant().applicant,
  fit: { score: 82, breakdown: {} },
  attachment_count: 1,
  conversation: null,
  unread_messages: 0,
  agreement: null,
  applied_at: "2026-12-06T10:00:00Z",
  ...overrides,
});

export const applicationDetail = (
  overrides: Partial<Schemas["VendorApplication"]> = {},
): Schemas["VendorApplication"] => {
  // The list item's extras aren't on the detail.
  /* eslint-disable @typescript-eslint/no-unused-vars */
  const {
    attachment_count: _count,
    conversation: _conversation,
    unread_messages: _unread,
    agreement: _agreement,
    ...item
  } = myApplication();
  /* eslint-enable @typescript-eslint/no-unused-vars */
  return {
    ...item,
    pitch: "I've painted six café murals in Pune.",
    answers: [{ question: "Can you share a mural you've painted?", answer: "Yes, see my link." }],
    attachments: [
      {
        id: "at1",
        kind: "link",
        title: "Portfolio",
        url: "https://example.org/meera",
        thumb_url: null,
      },
    ],
    decided_at: null,
    status_changed_at: "2026-12-06T10:00:00Z",
    offer_expires_at: null,
    timeline: [{ status: "applied", at: "2026-12-06T10:00:00Z", reason: "" }],
    interview: null,
    rejection_code: "",
    notes: [],
    tags: [],
    ...overrides,
  };
};

export const proposedInterview: Schemas["Interview"] = {
  id: "iiiiiiii-0000-4000-8000-000000000001",
  status: "proposed",
  slots: [
    { id: 1, starts_at: "2026-12-10T10:30:00Z", starts_at_ist: "Thu 10 Dec, 4:00 pm" },
    { id: 2, starts_at: "2026-12-11T05:30:00Z", starts_at_ist: "Fri 11 Dec, 11:00 am" },
  ],
  starts_at: null,
  starts_at_ist: "",
  duration_minutes: 30,
  video_link: "",
  note: "A quick video call to say hello.",
  timezone: "Asia/Kolkata",
  created_at: "2026-12-07T10:00:00Z",
};
