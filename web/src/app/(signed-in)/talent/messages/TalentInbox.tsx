"use client";

import { ConversationList } from "@/components/chat/ConversationList";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import { useLoad } from "@/lib/hooks/useLoad";

/** The talent's chats with hosts, newest first. Loaded once: only an open chat polls. */
export function TalentInbox() {
  const { state, reload } = useLoad(
    () => unwrap(api.GET("/api/v1/conversations/", { params: { query: { page_size: 100 } } })),
    "talent-inbox",
  );

  return (
    <div className="page">
      <header className="page__header">
        <h1 className="page__title">Messages</h1>
        <p className="page__lead">
          A chat opens when a host shortlists you or messages you about an application.
        </p>
      </header>
      {state.status === "loading" ? <LoadingState label="Loading your messages…" /> : null}
      {state.status === "error" ? (
        <ErrorState
          title="We couldn't load your messages"
          description={describeError(state.error)}
          retry={() => void reload()}
        />
      ) : null}
      {state.status === "ready" && state.data.results.length === 0 ? (
        <EmptyState
          title="No messages yet"
          description="When a host shortlists you or writes to you about an application, the chat shows up here."
          action={{ label: "Find gigs", href: "/talent/gigs" }}
        />
      ) : null}
      {state.status === "ready" && state.data.results.length ? (
        <ConversationList
          conversations={state.data.results}
          hrefFor={(id) => `/talent/messages/${id}`}
        />
      ) : null}
    </div>
  );
}
