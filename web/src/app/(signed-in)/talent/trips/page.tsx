import type { Metadata } from "next";

import { PendingSection } from "../PendingSection";

export const metadata: Metadata = { title: "Trips · Barterly" };

export default function TalentTripsPage() {
  return <PendingSection href="/talent/trips" />;
}
