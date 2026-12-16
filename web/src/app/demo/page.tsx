import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { DemoStart } from "@/components/demo/DemoStart";
import { HeroMap } from "@/components/landing/maps";
import { LegalFooter } from "@/components/legal/LegalFooter";
import { Logo } from "@/components/Logo";
import { LoadingState } from "@/components/ui/states";
import { demoSite } from "@/lib/server/env";

export const metadata: Metadata = { title: "Try the demo · Barterly" };

/** Production sends visitors to staging's demo, where it runs. Read at request time. */
async function DemoHere() {
  await connection();
  const site = demoSite();
  if (!site.here) redirect(`${site.url}/demo`);
  return <DemoStart />;
}

/** The no-sign-in demo. */
export default function DemoPage() {
  return (
    <div className="auth-page">
      <HeroMap className="auth-page__art" />
      <header className="auth-page__header">
        <Logo />
      </header>
      <main id="main" className="auth-page__main">
        <section className="auth-card demo-card" aria-labelledby="demo-title">
          <h1 id="demo-title" className="auth-card__title">
            Try Barterly
          </h1>
          <p className="auth-card__lead">
            A private sample account. No sign-in, nothing real, gone after 24 hours.
          </p>
          <Suspense fallback={<LoadingState label="Loading…" />}>
            <DemoHere />
          </Suspense>
          <p className="demo-card__signin">
            <Link href="/login">Sign in instead</Link>
          </p>
        </section>
      </main>
      <LegalFooter />
    </div>
  );
}
