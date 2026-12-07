import type { Metadata } from "next";

import { PendingSection } from "../PendingSection";

export const metadata: Metadata = { title: "Verification · Barterly" };

export default function TalentVerificationPage() {
  return <PendingSection href="/talent/verification" />;
}
