import type { Metadata } from "next";

import "./review.css";

import { StayReview } from "./StayReview";

export const metadata: Metadata = { title: "Review your stay · Barterly" };

export default function TalentTripReviewPage() {
  return <StayReview />;
}
