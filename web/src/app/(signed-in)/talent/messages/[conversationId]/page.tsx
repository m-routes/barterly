import type { Metadata } from "next";

import { TalentThread } from "./TalentThread";

export const metadata: Metadata = { title: "Chat · Barterly" };

export default function TalentConversationPage() {
  return <TalentThread />;
}
