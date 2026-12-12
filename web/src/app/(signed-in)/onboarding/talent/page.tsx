"use client";

import { useRouter } from "next/navigation";

import { RequireRole } from "@/components/auth/RequireRole";
import { HeroMap } from "@/components/landing/maps";
import { Logo } from "@/components/Logo";
import { TalentProfileEditor } from "@/components/talent/TalentProfileEditor";
import { useSession } from "@/lib/session/session";

function ProfileSetup() {
  const router = useRouter();
  const { reload } = useSession();
  return (
    <TalentProfileEditor
      onSaved={async (profile) => {
        if (!profile.profile_complete) return;
        await reload();
        router.replace("/talent");
      }}
    />
  );
}

export default function TalentOnboardingPage() {
  return (
    <div className="auth-page">
      <HeroMap className="auth-page__art" />
      <header className="auth-page__header">
        <Logo />
      </header>
      <main id="main" className="auth-page__main">
        <div className="auth-card auth-card--wide">
          <h1 className="auth-card__title">Set up your talent profile</h1>
          <p className="auth-card__lead">
            Hosts see this when you apply. You can change it at any time.
          </p>
          <RequireRole role="talent">{() => <ProfileSetup />}</RequireRole>
        </div>
      </main>
    </div>
  );
}
