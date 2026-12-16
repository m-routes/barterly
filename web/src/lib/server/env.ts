import "server-only";

/**
 * Runtime configuration, read from process.env on the server at request time.
 *
 * Nothing here is baked in at build time (no NEXT_PUBLIC_*), so one image can be
 * promoted from staging to production (see web/Dockerfile).
 */

const LOCAL_API_URL = "http://localhost:8000";

/** Base URL of the Django API, without a trailing slash or /api suffix. */
export function apiUrl(): string {
  const value = process.env.API_URL?.trim() || LOCAL_API_URL;
  return value.replace(/\/+$/, "");
}

/** Public Firebase web config. Not secret, but differs per environment. */
export type FirebaseWebConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  /** See lib/firebase/phoneAuth.ts. */
  testNumbersOnly?: boolean;
  localFake?: boolean;
};

/**
 * The acceptance suite's local stack signs in without Firebase (see phoneAuth.ts). Only
 * with BARTERLY_ENV unset or "local" and LOCAL_FAKE_SIGN_IN=1: a deployed web always
 * has BARTERLY_ENV set to staging or production (Terraform).
 */
export function localFakeSignIn(): boolean {
  const env = process.env.BARTERLY_ENV?.trim() || "local";
  return env === "local" && process.env.LOCAL_FAKE_SIGN_IN?.trim() === "1";
}

/**
 * Whether this sign-in may use Firebase test phone numbers only (no reCAPTCHA), for the
 * acceptance suite. Needs FIREBASE_TEST_NUMBERS_ALLOWED=1 on the server (staging) and
 * `?test_numbers=1` on the page; production refuses it whatever the variables say.
 */
export function testNumbersAllowed(requested: boolean): boolean {
  if (!requested) return false;
  if (process.env.BARTERLY_ENV?.trim() === "production") return false;
  return process.env.FIREBASE_TEST_NUMBERS_ALLOWED?.trim() === "1";
}

/** The Firebase web config, or null when sign-in isn't set up for this environment. */
export function firebaseWebConfig(): FirebaseWebConfig | null {
  if (localFakeSignIn()) {
    return {
      apiKey: "local",
      authDomain: "local",
      projectId: "local",
      appId: "local",
      localFake: true,
    };
  }
  const apiKey = process.env.FIREBASE_WEB_API_KEY?.trim();
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const appId = process.env.FIREBASE_WEB_APP_ID?.trim();
  if (!apiKey || !projectId || !appId) return null;
  const authDomain = process.env.FIREBASE_AUTH_DOMAIN?.trim() || `${projectId}.firebaseapp.com`;
  return { apiKey, authDomain, projectId, appId };
}

/** Error reporting. The DSN identifies the Sentry project; it isn't a secret. */
export type SentryConfig = { dsn: string; environment: string; release: string };

/** Sentry settings, or null when error reporting is off for this environment. */
export function sentryConfig(): SentryConfig | null {
  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) return null;
  return {
    dsn,
    environment: process.env.BARTERLY_ENV?.trim() || "local",
    release: process.env.SENTRY_RELEASE?.trim() || "unknown",
  };
}

/** Staging's web, where production's "Try the demo" goes. Override with DEMO_SITE_URL. */
const STAGING_WEB_URL = "https://barterly-web-staging-430344535597.asia-south1.run.app";

/**
 * Where the no-sign-in demo runs (apps.qa.demo on the API). Test environments run it
 * here; production never does (its API refuses) and links to staging's instead.
 */
export function demoSite(): { here: true } | { here: false; url: string } {
  const env = process.env.BARTERLY_ENV?.trim() || "local";
  if (env !== "production") return { here: true };
  const url = process.env.DEMO_SITE_URL?.trim() || STAGING_WEB_URL;
  return { here: false, url: url.replace(/\/+$/, "") };
}
