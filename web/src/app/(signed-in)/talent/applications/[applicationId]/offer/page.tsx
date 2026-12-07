import type { Metadata } from "next";

import "@/components/talent/trips/trips.css";

import { OfferView } from "@/components/talent/trips/OfferView";

export const metadata: Metadata = { title: "Offer · Barterly" };

export default function TalentOfferPage() {
  return <OfferView />;
}
