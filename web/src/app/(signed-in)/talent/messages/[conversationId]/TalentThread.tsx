"use client";

import { useParams } from "next/navigation";

import { ChatThread } from "@/components/chat/ChatThread";

/** One chat with a host: the shared thread, linking back to the talent's own pages. */
export function TalentThread() {
  const { conversationId } = useParams<{ conversationId: string }>();
  return (
    <ChatThread
      conversationId={conversationId}
      backHref="/talent/messages"
      applicationHref={(id) => `/talent/applications/${id}`}
    />
  );
}
