import type { Metadata } from "next";

import { NotificationInbox } from "@/components/notifications/NotificationInbox";

export const metadata: Metadata = { title: "Notifications · Barterly" };

export default function TalentNotificationsPage() {
  return <NotificationInbox />;
}
