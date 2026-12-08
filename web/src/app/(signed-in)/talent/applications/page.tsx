import "@/components/talent/discover/discover.css";

import type { Metadata } from "next";

import { MyApplications } from "@/components/talent/applications/MyApplications";

export const metadata: Metadata = { title: "Applications · Barterly" };

export default function TalentApplicationsPage() {
  return <MyApplications />;
}
