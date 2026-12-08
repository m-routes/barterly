import type { Metadata } from "next";

import { PassPage } from "./PassPage";

export const metadata: Metadata = { title: "Check-in pass · Barterly" };

export default function TalentPassPage() {
  return <PassPage />;
}
