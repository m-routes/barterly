import type { Metadata } from "next";

import { TalentInbox } from "./TalentInbox";

export const metadata: Metadata = { title: "Messages · Barterly" };

export default function TalentMessagesPage() {
  return <TalentInbox />;
}
