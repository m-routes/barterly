"use client";

import Link from "next/link";

import { ApplicationStatusChip, Chip } from "@/components/ui/StatusChip";
import type { components } from "@/lib/api/schema";
import { formatDate } from "@/lib/format";

export type ConversationSummary = components["schemas"]["Conversation"];

/**
 * Conversations as rows: who, which gig, the last message, status, unread count and when.
 * Hosts and talent both use it; `hrefFor` says where each row opens.
 */
export function ConversationList({
  conversations,
  hrefFor,
}: {
  conversations: readonly ConversationSummary[];
  hrefFor: (conversationId: string) => string;
}) {
  return (
    <ul className="inbox">
      {conversations.map((c) => (
        <li key={c.id}>
          <Link href={hrefFor(c.id)} className="inbox__row">
            <span className="inbox__who">
              <strong>{c.other.name}</strong>
              <span className="field__hint">{c.gig_title}</span>
            </span>
            <span className="inbox__last">
              {c.last_message
                ? `${c.last_message.mine ? "You: " : ""}${c.last_message.body}`
                : "No messages yet"}
            </span>
            <span className="inbox__meta">
              <ApplicationStatusChip status={c.application_status} />
              {c.unread ? <Chip tone="dark">{c.unread} unread</Chip> : null}
              <span className="field__hint">{formatDate(c.last_message_at ?? c.opened_at)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
