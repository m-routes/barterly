import type { Metadata } from "next";

import { PendingSection } from "../PendingSection";

export const metadata: Metadata = { title: "Wallet · Barterly" };

export default function TalentWalletPage() {
  return <PendingSection href="/talent/wallet" />;
}
