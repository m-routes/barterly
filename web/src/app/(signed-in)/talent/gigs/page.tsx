import "@/components/talent/discover/discover.css";

import type { Metadata } from "next";
import { Suspense } from "react";

import { LoadingState } from "@/components/ui/states";

import { GigSearch } from "./GigSearch";

export const metadata: Metadata = { title: "Find gigs · Barterly" };

export default function TalentGigsPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading gigs…" />}>
      <GigSearch />
    </Suspense>
  );
}
