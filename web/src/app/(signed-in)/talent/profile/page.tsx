"use client";

import { useState } from "react";

import { TalentProfileEditor } from "@/components/talent/TalentProfileEditor";

export default function TalentProfilePage() {
  const [saved, setSaved] = useState(false);
  return (
    <div className="page page--narrow">
      <header className="page__header">
        <h1 className="page__title">Profile</h1>
        <p className="page__lead">Hosts see this when you apply.</p>
      </header>
      {saved ? (
        <p className="notice" role="status">
          Profile saved.
        </p>
      ) : null}
      <TalentProfileEditor onSaved={() => setSaved(true)} />
    </div>
  );
}
