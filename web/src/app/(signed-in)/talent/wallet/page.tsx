import type { Metadata } from "next";

import { WalletPage } from "./WalletPage";

import "./wallet.css";

export const metadata: Metadata = { title: "Wallet · Barterly" };

export default function TalentWalletPage() {
  return <WalletPage />;
}
