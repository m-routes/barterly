import "@/components/talent/discover/discover.css";

import type { Metadata } from "next";

import { GigDetail } from "./GigDetail";

export const metadata: Metadata = { title: "Gig · Barterly" };

export default function TalentGigPage() {
  return <GigDetail />;
}
