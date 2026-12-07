"use client";

import { useCallback, useEffect, useState } from "react";

import { ErrorState, LoadingState } from "@/components/ui/states";
import { api, unwrap } from "@/lib/api/client";
import { ApiError, describeError } from "@/lib/api/errors";
import type { Skill, TalentProfile } from "@/lib/api/types";

import { TalentProfileForm } from "./TalentProfileForm";

type Load =
  | { status: "loading" }
  | { status: "ready"; profile: TalentProfile | null; skills: Skill[] }
  | { status: "error"; error: unknown };

async function loadProfile(): Promise<TalentProfile | null> {
  try {
    return await unwrap(api.GET("/api/v1/profiles/talent/me/"));
  } catch (error) {
    // No profile yet: the first save creates it.
    if (error instanceof ApiError && error.code === "profile_not_found") return null;
    throw error;
  }
}

/** Loads the talent profile and the skill list, then shows the form. */
export function TalentProfileEditor({
  onSaved,
}: {
  onSaved: (profile: TalentProfile) => void | Promise<void>;
}) {
  const [load, setLoad] = useState<Load>({ status: "loading" });

  const fetchAll = useCallback(async () => {
    setLoad({ status: "loading" });
    try {
      const [profile, skills] = await Promise.all([
        loadProfile(),
        unwrap(api.GET("/api/v1/profiles/skills/")),
      ]);
      setLoad({ status: "ready", profile, skills });
    } catch (error) {
      setLoad({ status: "error", error });
    }
  }, []);

  useEffect(() => {
    // Loading is this effect's job; its result is state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchAll();
  }, [fetchAll]);

  if (load.status === "loading") return <LoadingState label="Loading your profile…" />;
  if (load.status === "error") {
    return (
      <ErrorState
        title="We couldn't load your profile"
        description={describeError(load.error)}
        retry={() => void fetchAll()}
      />
    );
  }
  return <TalentProfileForm initial={load.profile} skills={load.skills} onSaved={onSaved} />;
}
