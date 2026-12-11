import type { Metadata } from "next";

import { TalentVerificationPage } from "./TalentVerificationPage";

import "./verification.css";

export const metadata: Metadata = { title: "Verification · Barterly" };

export default function Page() {
  return <TalentVerificationPage />;
}
