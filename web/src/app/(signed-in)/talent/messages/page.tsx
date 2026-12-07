import type { Metadata } from "next";

import { PendingSection } from "../PendingSection";

export const metadata: Metadata = { title: "Messages · Barterly" };

export default function TalentMessagesPage() {
  return <PendingSection href="/talent/messages" />;
}
