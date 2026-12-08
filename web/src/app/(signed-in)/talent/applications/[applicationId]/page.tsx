import "@/components/talent/discover/discover.css";

import type { Metadata } from "next";

import { ApplicationDetail } from "@/components/talent/applications/ApplicationDetail";

export const metadata: Metadata = { title: "Application · Barterly" };

export default function TalentApplicationPage() {
  return <ApplicationDetail />;
}
