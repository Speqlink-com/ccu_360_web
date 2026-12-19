"use client";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { apiRequest } from "@/lib/api/client";
import { Icon } from "@/components/ui/icon";
import { Notice, QueryState, stamp, Status } from "@/features/live/shared";
import {
  assistantAnswer,
  factText,
  latestMeasurements,
  patientBriefing,
  staffCapabilities,
  questionRecords,
  type AssistantAnswer,
} from "./staff-contract";

export function PatientUpdate({
  encounterId,
  compact = false,
  onDocument,
  onHistory,
}: {
  encounterId: string;
  compact?: boolean;
  onDocument?: () => void;
  onHistory?: () => void;
}) {
  const org = useIdentity().data!.organization_id!;
  const caps = useLiveQuery(org, "agent/capabilities", staffCapabilities);
  const query = useLiveQuery(
    org,
    `agent/briefings/${encounterId}`,
    patientBriefing,
    !!caps.data?.briefings_enabled,
    15_000,
  );
  // Do not show an older patient's response while switching records.
  return (
    <section className="patient-update" aria-label="Latest patient information">
      <header className="care-panel-heading">
        <span className="care-panel-title">
          <Icon name="activity" size={22} />
          <h2>Latest patient information</h2>
        </span>
        {caps.data?.briefings_enabled && (
          <button
            className="care-text-button"
            disabled={query.isFetching}
            onClick={() => query.refetch()}
            aria-label="Refresh patient information"
          >
            <Icon name="refresh" size={18} />
          </button>
        )}
      </header>
      <QueryState query={caps} />
      {caps.data && !caps.data.briefings_enabled && (
        <div className="care-empty">
          <p>Open the patient record to review notes and observations.</p>
          {onDocument && (
            <button className="care-text-button" onClick={onDocument}>
              Open documentation <Icon name="arrow" size={16} />
            </button>
          )}
        </div>
      )}
      {!!caps.data?.briefings_enabled && <QueryState query={query} />}
      {caps.data?.briefings_enabled && query.data && !query.isError && (
        <>
          <div className="patient-update-summary">
            <span className="care-kicker">Recent changes</span>
            <p>{query.data.summary}</p>
            <small>
              Updated{" "}
              {stamp(query.data.last_updated_at ?? query.data.generated_at)}
            </small>
          </div>
          <div className="care-measurements">
            {latestMeasurements(query.data.observations)
              .slice(0, compact ? 4 : 12)
              .map((item) => (
                <article className="care-measurement" key={item.id}>
                  <span>{item.label}</span>
                  <strong>
                    {factText(item.value)} <small>{item.unit}</small>
                  </strong>
                  <span
                    className={`care-verification ${item.verification_conflict || item.verification.includes("disputed") ? "is-disputed" : ""}`}
                  >
                    {item.verification_conflict
                      ? "Conflicting reviews"
                      : item.verification.includes("disputed")
                        ? "Disputed"
                        : item.verification.includes("verified")
                          ? "Verified"
                          : "Not yet verified"}
                  </span>
                  <small>
                    {stamp(item.observed_at)} ·{" "}
                    {item.author.display_name ?? "Recorded source"}
                  </small>
                </article>
              ))}
          </div>
          {!compact && (
            <div className="care-current-notes">
              <h3>Notes & assessments</h3>
              {query.data.documentation.slice(0, 8).map((record) => (
                <article key={record.id} className="care-note">
                  <header>
                    <strong>{record.section}</strong>
                    <Status value={record.status} />
                  </header>
                  {record.fields.map((field, index) => (
                    <p key={`${field.label}:${index}`}>
                      <b>{field.label}</b>{" "}
                      {field.value
                        ? factText(field.value)
                        : "Open the full record to view this value."}
                    </p>
                  ))}
                  {record.values_omitted && (
                    <p>Open documentation to view the complete record.</p>
                  )}
                  <small>
                    {record.author.display_name ?? "Recorded source"} · Observed{" "}
                    {stamp(record.observed_at)} · Recorded{" "}
                    {stamp(record.recorded_at)}
                  </small>
                </article>
              ))}
              {!query.data.documentation.length && (
                <p className="care-muted">No notes recorded yet.</p>
              )}
            </div>
          )}
          {!!query.data.your_work.length && (
            <div className="care-current-work">
              <h3>Your team’s outstanding actions</h3>
              {query.data.your_work.slice(0, compact ? 3 : 20).map((item) => (
                <div className="care-work-row" key={item.id}>
                  <span>
                    {item.title}
                    <small>
                      {item.due_at
                        ? `Due ${stamp(item.due_at)}`
                        : "No due time"}
                    </small>
                  </span>
                  <Status value={item.status} />
                </div>
              ))}
            </div>
          )}
          <footer className="care-source-footer">
            <span>Recent records · Source authors and times retained</span>
            {onHistory && (
              <button className="care-text-button" onClick={onHistory}>
                Full history <Icon name="arrow" size={15} />
              </button>
            )}
          </footer>
        </>
      )}
      {!!caps.data?.assistant_enabled && !query.isError && (
        <PatientQuestions
          key={encounterId}
          encounterId={encounterId}
          currentVersion={query.data?.version}
        />
      )}
    </section>
  );
}

function PatientQuestions({
  encounterId,
  currentVersion,
}: {
  encounterId: string;
  currentVersion?: number;
}) {
  const [question, setQuestion] = useState("");
  const answer = useMutation({
    mutationFn: (question: string) =>
      apiRequest("/api/v1/agent/assistant/questions", assistantAnswer, {
        method: "POST",
        body: { encounter_id: encounterId, question },
      }),
  });
  return (
    <div className="care-assistant">
      <h3>
        <Icon name="connect" size={19} /> Ask about this patient
      </h3>
      <div className="care-question-shortcuts">
        {[
          "Patient summary",
          "Latest patient results",
          "My outstanding work",
        ].map((label) => (
          <button
            key={label}
            disabled={answer.isPending}
            onClick={() => {
              setQuestion(label);
              answer.mutate(label);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (question.trim()) answer.mutate(question.trim());
        }}
      >
        <label className="sr-only" htmlFor={`patient-question-${encounterId}`}>
          Patient question
        </label>
        <input
          id={`patient-question-${encounterId}`}
          maxLength={500}
          placeholder="e.g. latest blood pressure"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          autoComplete="off"
        />
        <button
          disabled={answer.isPending || !question.trim()}
          aria-label="Ask patient question"
        >
          <Icon name="arrow" size={19} />
        </button>
      </form>
      <Notice error={answer.error} />
      {answer.isPending && <p role="status">Checking the patient record…</p>}
      {answer.data && (
        <div className="care-answer" role="status">
          <p>{answer.data.answer}</p>
          <QuestionDetails answer={answer.data} />
          {answer.data.source_version !== undefined &&
            currentVersion !== undefined &&
            answer.data.source_version < currentVersion && (
              <p className="care-stale">
                New information is available. Ask again for an updated answer.
              </p>
            )}
          <small>
            From recorded information · Clinical decisions remain yours
          </small>
        </div>
      )}
    </div>
  );
}

function QuestionDetails({ answer }: { answer: AssistantAnswer }) {
  const records = questionRecords(answer.data);
  return (
    <div className="care-answer-records">
      {records.observations.slice(0, 5).map((item) => (
        <article key={item.id} className="care-note">
          <strong>
            {item.label}: {factText(item.value)} {item.unit ?? ""}
          </strong>
          <small className="block">
            {item.verification_conflict
              ? "Conflicting reviews"
              : item.verification.includes("disputed")
                ? "Disputed"
                : item.verification.includes("verified")
                  ? "Verified"
                  : "Not yet verified"}{" "}
            · {item.author.display_name ?? "Recorded source"} ·{" "}
            {stamp(item.observed_at)}
          </small>
        </article>
      ))}
      {records.documentation.slice(0, 5).map((item) => (
        <article key={item.id} className="care-note">
          <header>
            <strong>{item.section}</strong>
            <Status value={item.status} />
          </header>
          {item.fields.map((field, index) => (
            <p key={index}>
              <b>{field.label}</b>
              {field.value
                ? factText(field.value)
                : "Open the full record for this value."}
            </p>
          ))}
          <small>
            {item.author.display_name ?? "Recorded source"} ·{" "}
            {stamp(item.recorded_at)}
          </small>
        </article>
      ))}
      {records.work.slice(0, 8).map((item) => (
        <div key={item.id} className="care-work-row">
          <span>
            {item.title}
            <small>
              {item.due_at ? `Due ${stamp(item.due_at)}` : "No due time"}
            </small>
          </span>
          <Status value={item.status} />
        </div>
      ))}
      {answer.intent === "my_work" &&
        Array.isArray(answer.data) &&
        answer.data.length === 0 && (
          <p>No outstanding team actions in this record window.</p>
        )}
    </div>
  );
}
