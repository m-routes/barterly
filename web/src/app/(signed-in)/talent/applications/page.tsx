import type { Metadata } from "next";

import { PendingSection } from "../PendingSection";

export const metadata: Metadata = { title: "Applications · Barterly" };

export default function TalentApplicationsPage() {
  return <PendingSection href="/talent/applications" />;
}
