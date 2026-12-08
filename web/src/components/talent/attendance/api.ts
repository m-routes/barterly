import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

/**
 * The talent's side of a stay: the check-in pass, the hour log and the deliverables
 * (backend apps/attendance and apps/deliverables). Mirrors the app's
 * attendance_repository.dart and deliverables_repository.dart.
 */

type Schemas = components["schemas"];

export type Pass = Schemas["Pass"];
export type PassLocation = NonNullable<Schemas["PassRequest"]["location"]>;
export type HoursWeek = Schemas["HoursWeek"];
export type HourLog = Schemas["HourLog"];
export type HoursCheck = Schemas["HoursCheck"];
export type LoggedHours = Schemas["LoggedHours"];
export type Deliverable = Schemas["TrackedDeliverable"];
export type DeliverableStatus = Schemas["DeliverableStatusEnum"];
export type BookingStatus = Schemas["BookingStatusEnum"];

/** What these pages need from the agreement: the booking it belongs to. */
export type Trip = {
  agreementId: string;
  bookingId: string;
  bookingStatus: BookingStatus;
  gigTitle: string;
};

export async function loadTrip(agreementId: string): Promise<Trip> {
  const agreement = await unwrap(
    api.GET("/api/v1/agreements/{agreement_id}/", {
      params: { path: { agreement_id: agreementId } },
    }),
  );
  return {
    agreementId,
    bookingId: agreement.booking,
    bookingStatus: agreement.booking_status,
    gigTitle: agreement.gig_title,
  };
}

/** A fresh pass. `location` is recorded only if the talent gave location consent. */
export function fetchPass(bookingId: string, location: PassLocation | null): Promise<Pass> {
  return unwrap(
    api.POST("/api/v1/bookings/{booking_id}/attendance/pass/", {
      params: { path: { booking_id: bookingId } },
      body: { location },
    }),
  );
}

export function loadWeek(bookingId: string, day: string): Promise<HoursWeek> {
  return unwrap(
    api.GET("/api/v1/bookings/{booking_id}/hours/", {
      params: { path: { booking_id: bookingId }, query: { week: day } },
    }),
  );
}

export function checkHours(bookingId: string, day: string, minutes: number): Promise<HoursCheck> {
  return unwrap(
    api.POST("/api/v1/bookings/{booking_id}/hours/check/", {
      params: { path: { booking_id: bookingId } },
      body: { day, minutes, note: "" },
    }),
  );
}

export function logHours(
  bookingId: string,
  day: string,
  minutes: number,
  note: string,
): Promise<LoggedHours> {
  return unwrap(
    api.POST("/api/v1/bookings/{booking_id}/hours/", {
      params: { path: { booking_id: bookingId } },
      body: { day, minutes, note },
    }),
  );
}

export function loadDeliverables(bookingId: string): Promise<Deliverable[]> {
  return unwrap(
    api.GET("/api/v1/bookings/{booking_id}/deliverables/items/", {
      params: { path: { booking_id: bookingId } },
    }),
  );
}

export function submitDeliverable(
  deliverableId: string,
  body: { post_url: string; file_ids: string[]; note: string; disclosure_confirmed: boolean },
): Promise<Deliverable> {
  return unwrap(
    api.POST("/api/v1/deliverables/items/{deliverable_id}/submit/", {
      params: { path: { deliverable_id: deliverableId } },
      body,
    }),
  );
}

export function reportStats(
  deliverableId: string,
  body: {
    screenshot_id: string;
    views: number | null;
    likes: number | null;
    comments: number | null;
  },
): Promise<Schemas["PostStats"]> {
  return unwrap(
    api.POST("/api/v1/deliverables/items/{deliverable_id}/stats/", {
      params: { path: { deliverable_id: deliverableId } },
      body,
    }),
  );
}
