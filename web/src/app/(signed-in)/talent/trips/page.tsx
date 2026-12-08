import type { Metadata } from "next";

import "@/components/talent/trips/trips.css";

import { TripsList } from "@/components/talent/trips/TripsList";

export const metadata: Metadata = { title: "Trips · Barterly" };

export default function TalentTripsPage() {
  return <TripsList />;
}
