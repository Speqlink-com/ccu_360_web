"use client";
import { useState } from "react";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { SideDrawer } from "@/components/ui/side-drawer";
import {
  ActionForm,
  Panel,
  Field,
  QueryState,
  Status,
  Pager,
  stamp,
  value,
} from "@/features/live/shared";
import { buttonClasses } from "@/lib/presentation";
import {
  run,
  runList,
  detail,
  options,
  capability,
  findingLabels,
  adapterLabels,
  valueLabels,
  actionLabels,
} from "./contracts";

export function CoordinationAssistant({
  encounterId,
}: {
  encounterId: string;
}) {
  const user = useIdentity().data!;
  return (
    <AssistantWorkspace
      key={`${user.id}:${user.organization_id}:${encounterId}`}
      encounterId={encounterId}
    />
  );
}
function AssistantWorkspace({ encounterId }: { encounterId: string }) {
  const org = useIdentity().data!.organization_id!;
  const [selected, setSelected] = useState<string | null>(null),
    [offset, setOffset] = useState(0),
    [clientId, setClientId] = useState(() => crypto.randomUUID());
  const caps = useLiveQuery(org, "agent/capabilities", capability);
  const active = !!(
    caps.data?.enabled &&
    caps.data.worker_enabled &&
    caps.data.tools_configured
  );
  const choices = useLiveQuery(
    org,
    `agent/options/${encounterId}`,
    options,
    active,
  );
  const history = useLiveQuery(
    org,
    `agent/runs?encounter_id=${encounterId}&offset=${offset}&limit=9`,
    runList,
    !!caps.data?.enabled,
    10000,
  );
  return (
    <Panel title="Coordination assistant" icon="shield">
      <QueryState query={caps} />
      {caps.data && !active && (
        <p>
          Assistant activation is pending. Your patient record and team
          workflows remain available.
        </p>
      )}
      {active && (
        <>
          <QueryState query={choices} />
          {choices.data?.active && choices.data.roles.length > 0 && (
            <ActionForm
              scope={org}
              path="agent/runs"
              label="Prepare coordination review"
              successMessage="Review requested."
              body={(form) => ({
                client_id: clientId,
                encounter_id: encounterId,
                expected_encounter_version: choices.data!.encounter_version,
                role_id: value(form, "role_id"),
                purpose: value(form, "purpose"),
              })}
              onSuccess={(result) => {
                setSelected(run.parse(result).id);
                setClientId(crypto.randomUUID());
              }}
            >
              <Field name="role_id" label="My responsible team">
                <option value="">Choose your care team</option>
                {choices.data.roles.map((role) => (
                  <option value={role.id} key={role.id}>
                    {role.name}
                  </option>
                ))}
              </Field>
              <Field
                name="purpose"
                label="Review purpose"
                defaultValue="coordination_review"
              >
                <option value="coordination_review">Coordination review</option>
                <option value="handover_readiness">Handover readiness</option>
              </Field>
            </ActionForm>
          )}
        </>
      )}
      {caps.data?.enabled && (
        <>
          <QueryState query={history} />
          <div className="mt-5 max-h-[400px] overflow-auto space-y-3">
            {history.data?.items.slice(0, 8).map((item) => (
              <article
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4 shadow-sm"
                key={item.id}
              >
                <div>
                  <strong>
                    {item.purpose === "handover_readiness"
                      ? "Handover readiness"
                      : "Coordination review"}
                  </strong>
                  <p>{stamp(item.created_at)}</p>
                </div>
                <Status value={item.state} />
                <button
                  className={buttonClasses.secondary}
                  onClick={() => setSelected(item.id)}
                >
                  Open review
                </button>
              </article>
            ))}
          </div>
          <Pager
            offset={offset}
            count={Math.min(history.data?.items.length ?? 0, 8)}
            size={8}
            hasMore={(history.data?.items.length ?? 0) > 8}
            change={setOffset}
          />
        </>
      )}
      {selected && <Review id={selected} close={() => setSelected(null)} />}
    </Panel>
  );
}
function Review({ id, close }: { id: string; close: () => void }) {
  const org = useIdentity().data!.organization_id!;
  const query = useLiveQuery(org, `agent/runs/${id}`, detail, true, 5000);
  return (
    <SideDrawer
      title="Coordination review"
      eyebrow="CCU360 ASSISTANT"
      subtitle="Evidence-linked operational suggestions"
      closeLabel="Close assistant review"
      onClose={close}
    >
      <QueryState query={query} />
      {query.data && (
        <>
          <div className="flex justify-between gap-3">
            <Status value={query.data.run.state} />
            <span>
              {query.data.run.result_mode === "model"
                ? "Model assisted"
                : "Deterministic review"}
            </span>
          </div>
          {query.data.stale &&
            ["queued", "running", "succeeded", "fallback"].includes(
              query.data.run.state,
            ) && (
              <p className="my-4 rounded-xl border border-border p-4">
                This snapshot has expired or the journey changed. Request a
                fresh review before acting.
              </p>
            )}
          {query.data.suggestion && (
            <section className="my-5 space-y-3">
              {query.data.suggestion.findings.map((code) => (
                <div
                  className="rounded-xl border border-border bg-surface p-4 shadow-sm"
                  key={code}
                >
                  <strong>
                    {findingLabels[code] ?? "Evidence needs review"}
                  </strong>
                </div>
              ))}
              {query.data.suggestion.uncertainty === "incomplete_evidence" && (
                <p>Evidence is incomplete. Check the source records.</p>
              )}
            </section>
          )}
          {query.data.can_approve && (
            <ActionForm
              key={query.data.run.version}
              scope={org}
              path={`agent/runs/${id}/decisions`}
              label="Approve coordination task"
              successMessage="Your decision was recorded."
              body={(form) => ({
                expected_version: query.data!.run.version,
                result_hash: query.data!.run.result_hash,
                action: value(form, "action"),
                reason: value(form, "reason"),
              })}
            >
              <p>
                A task titled “Review outstanding coordination items” will be
                linked to your responsible team.
              </p>
              <Field
                name="action"
                label="My decision"
                defaultValue="approve_task"
              >
                <option value="approve_task">Approve task</option>
                <option value="reject">Reject suggestion</option>
              </Field>
              <Field
                name="reason"
                label="Decision reason"
                type="textarea"
                minLength={10}
                maxLength={500}
              />
            </ActionForm>
          )}
          {["queued", "running"].includes(query.data.run.state) && (
            <ActionForm
              scope={org}
              path={`agent/runs/${id}/decisions`}
              label="Cancel this review"
              body={(form) => ({
                expected_version: query.data!.run.version,
                action: "cancel",
                reason: value(form, "reason"),
              })}
            >
              <Field
                name="reason"
                label="Cancellation reason"
                minLength={10}
                maxLength={500}
              />
            </ActionForm>
          )}
          <section className="mt-6">
            <h3 className="font-semibold">Source evidence</h3>
            <div className="mt-3 max-h-[350px] overflow-auto space-y-3">
              {query.data.evidence.map((item) => (
                <article
                  className="rounded-xl border border-border p-4"
                  key={item.alias}
                >
                  <strong>
                    {adapterLabels[item.facts.adapter] ?? "Journey evidence"}
                  </strong>
                  <p>
                    Journey revision {item.facts.encounter_version} ·{" "}
                    {stamp(item.facts.recorded_at)}
                  </p>
                  {Object.entries(item.facts.values).map(([key, value]) => (
                    <p key={key}>
                      {valueLabels[key] ?? "Recorded value"}:{" "}
                      {typeof value === "boolean"
                        ? value
                          ? "Yes"
                          : "No"
                        : value}
                    </p>
                  ))}
                </article>
              ))}
            </div>
          </section>
          <details className="mt-5">
            <summary className="cursor-pointer font-semibold">
              Verified review history
            </summary>
            <div className="mt-3 max-h-[300px] overflow-auto space-y-3">
              {query.data.history.map((item) => (
                <article
                  className="border-b border-border pb-3"
                  key={item.version}
                >
                  <strong>
                    {actionLabels[item.envelope.action] ?? "Review updated"}
                  </strong>
                  <p>{stamp(item.envelope.recorded_at)}</p>
                  {item.content.reason && <p>{item.content.reason}</p>}
                </article>
              ))}
            </div>
          </details>
        </>
      )}
    </SideDrawer>
  );
}
