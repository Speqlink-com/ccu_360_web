"use client";
import { useState } from "react";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { SideDrawer } from "@/components/ui/side-drawer";
import {
  ActionForm,
  Field,
  Panel,
  QueryState,
  Status,
  Pager,
  stamp,
  value,
} from "@/features/live/shared";
import { buttonClasses } from "@/lib/presentation";
import { capability, workflowList, workflowDetail } from "./contracts";

export function JourneyReviews({ encounterId }: { encounterId: string }) {
  const user = useIdentity().data!;
  return (
    <ReviewList
      key={`${user.id}:${user.organization_id}:${encounterId}`}
      encounterId={encounterId}
    />
  );
}
function ReviewList({ encounterId }: { encounterId: string }) {
  const org = useIdentity().data!.organization_id!;
  const [selected, setSelected] = useState<string | null>(null),
    [offset, setOffset] = useState(0);
  const caps = useLiveQuery(org, "orchestration/capabilities", capability);
  const list = useLiveQuery(
    org,
    `orchestration/workflows?encounter_id=${encounterId}&offset=${offset}&limit=9`,
    workflowList,
    !!caps.data?.enabled,
    15000,
  );
  return (
    <Panel title="Result review workflow" icon="shield">
      <QueryState query={caps} />
      {caps.data && !caps.data.enabled && (
        <p>Review workflows are awaiting facility activation.</p>
      )}
      {caps.data?.enabled && (
        <>
          <QueryState query={list} />
          <div className="max-h-[430px] overflow-auto space-y-3">
            {list.data?.items.slice(0, 8).map((row) => (
              <article
                key={row.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border p-4 shadow-sm"
              >
                <div>
                  <strong>
                    {row.consultation_id
                      ? "Consultation acknowledgement watch"
                      : "Finalized result review"}
                  </strong>
                  <p>Updated {stamp(row.updated_at)}</p>
                </div>
                <Status value={row.state} />
                <button
                  className={buttonClasses.secondary}
                  onClick={() => setSelected(row.id)}
                >
                  Open review
                </button>
              </article>
            ))}
            {list.data && !list.data.items.length && (
              <p>No result-review workflows for this journey.</p>
            )}
          </div>
          <Pager
            offset={offset}
            count={Math.min(list.data?.items.length ?? 0, 8)}
            size={8}
            hasMore={(list.data?.items.length ?? 0) > 8}
            change={setOffset}
          />
        </>
      )}
      {selected && (
        <ReviewRecord id={selected} close={() => setSelected(null)} />
      )}
    </Panel>
  );
}
function ReviewRecord({ id, close }: { id: string; close: () => void }) {
  const org = useIdentity().data!.organization_id!;
  const [historyOffset, setHistoryOffset] = useState(0);
  const query = useLiveQuery(
    org,
    `orchestration/workflows/${id}?history_offset=${historyOffset}&history_limit=50`,
    workflowDetail,
    true,
    15000,
  );
  return (
    <SideDrawer
      title="Result review"
      eyebrow="JOURNEY WORKFLOW"
      subtitle="Human review and responsibility"
      closeLabel="Close review"
      onClose={close}
    >
      <QueryState query={query} />
      {query.data && (
        <>
          <div className="flex justify-between">
            <Status value={query.data.workflow.state} />
            <span>Revision {query.data.workflow.version}</span>
          </div>
          {query.data.workflow.state === "held" && (
            <p className="my-4 rounded-xl border border-border p-4">
              This review is held. Check the source record and contact the
              facility integration administrator.
            </p>
          )}
          <section className="my-5 rounded-xl border border-border p-4">
            <h3 className="font-semibold">Current coverage</h3>
            <Status value={query.data.coverage.state} />
            {query.data.coverage.candidates.map((p) => (
              <p key={p.membership_id}>
                {p.display_name} · until {stamp(p.ends_at)}
              </p>
            ))}
          </section>
          {query.data.document_reference && (
            <p className="mb-4 break-all">
              Source report reference:{" "}
              <strong>{query.data.document_reference}</strong>
            </p>
          )}
          {query.data.workflow.consultation_id && (
            <p className="mb-4">
              Open the linked consultation in Connect 360 to acknowledge or
              manage the clinical request.
            </p>
          )}
          <ReviewActions
            key={query.data.workflow.version}
            org={org}
            id={id}
            version={query.data.workflow.version}
            permissions={query.data.permissions}
          />
          <section className="mt-6 space-y-3">
            <h3 className="font-semibold">Verified history</h3>
            <div className="max-h-[430px] overflow-auto space-y-3">
              {query.data.history.map((event) => (
                <article
                  key={event.id}
                  className="rounded-xl border border-border p-4"
                >
                  <strong>{event.envelope.action.replaceAll("_", " ")}</strong>
                  <p>
                    {event.envelope.actor.display_name ??
                      (event.envelope.actor.type === "integration"
                        ? "Authenticated integration"
                        : "Journey workflow service")}{" "}
                    · {stamp(event.envelope.recorded_at)}
                  </p>
                  {event.content.reason && (
                    <p className="mt-2 whitespace-pre-wrap">
                      {event.content.reason}
                    </p>
                  )}
                </article>
              ))}
            </div>
            <Pager
              offset={historyOffset}
              count={query.data.history.length}
              size={50}
              hasMore={query.data.history_has_more}
              change={setHistoryOffset}
            />
          </section>
        </>
      )}
    </SideDrawer>
  );
}
function ReviewActions({
  org,
  id,
  version,
  permissions,
}: {
  org: string;
  id: string;
  version: number;
  permissions: { acknowledge: boolean; complete: boolean; takeover: boolean };
}) {
  const [clientId] = useState(() => crypto.randomUUID());
  const action = permissions.acknowledge
    ? "acknowledge"
    : permissions.complete
      ? "complete"
      : permissions.takeover
        ? "takeover"
        : null;
  if (!action) return null;
  const label = {
    acknowledge: "Acknowledge review",
    complete: "Record review completion",
    takeover: "Take over review for my shift",
  }[action];
  return (
    <ActionForm
      scope={org}
      path={`orchestration/workflows/${id}/commands`}
      label={label}
      body={(form) => ({
        client_id: clientId,
        expected_version: version,
        action,
        reason: value(form, "reason"),
      })}
    >
      <Field
        name="reason"
        label={
          action === "complete"
            ? "Review evidence reference / completion note"
            : "Responsibility note"
        }
        type="textarea"
        minLength={10}
        maxLength={500}
      />
    </ActionForm>
  );
}
