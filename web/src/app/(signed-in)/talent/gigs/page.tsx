import type { Metadata } from "next";

import { PendingSection } from "../PendingSection";

export const metadata: Metadata = { title: "Find gigs · Barterly" };

export default function TalentGigsPage() {
  return <PendingSection href="/talent/gigs" />;
}
