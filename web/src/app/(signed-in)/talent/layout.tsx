import "../console/console.css";

import { TalentShell } from "./TalentShell";

/** Talent pages share the console's frame and styles, with their own sections. */
export default function TalentLayout({ children }: { children: React.ReactNode }) {
  return <TalentShell>{children}</TalentShell>;
}
