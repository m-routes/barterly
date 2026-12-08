import type { Metadata } from "next";

import { NotificationSettings } from "@/components/notifications/NotificationSettings";

export const metadata: Metadata = { title: "Notification settings · Barterly" };

export default function TalentNotificationSettingsPage() {
  return <NotificationSettings />;
}
