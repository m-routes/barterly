"use client";

import { ConversationList } from "@/components/chat/ConversationList";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { api, unwrap } from "@/lib/api/client";
import { describeError } from "@/lib/api/errors";
import { useLoad } from "@/lib/hooks/useLoad";

/** Conversations with applicants, newest first. Loaded once: only an open chat polls. */
export function Inbox() {
  const { state, reload } = useLoad(
    () => unwrap(api.GET("/api/v1/conversations/", { params: { query: { page_size: 100 } } })),
    "inbox",
  );

  return (
    <div className="page">
      <header className="page__header">
        <h1 className="page__title">Messages</h1>
        <p className="page__lead">A chat opens when you shortlist or message an applicant.</p>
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
          description="Shortlist an applicant, or open one and choose Message, to start a chat."
          action={{ label: "Applicants", href: "/console/applicants" }}
        />
      ) : null}
      {state.status === "ready" && state.data.results.length ? (
        <ConversationList
          conversations={state.data.results}
          hrefFor={(id) => `/console/messages/${id}`}
        />
      ) : null}
    </div>
  );
}
