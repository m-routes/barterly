import type { Metadata } from "next";

import { TalentHome } from "./TalentHome";

export const metadata: Metadata = { title: "Home · Barterly" };

export default function TalentHomePage() {
  return <TalentHome />;
}
