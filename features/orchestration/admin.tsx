"use client";
import { useState } from "react";
import { z } from "zod";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { useChoices, ChoiceLoader } from "@/features/live/choices";
import { teamRole } from "@/features/live/journey-contract";
import {
  ActionForm,
  Panel,
  QueryState,
  Field,
  Status,
  Pager,
  stamp,
  value,
} from "@/features/live/shared";
import { policy, sources, quarantines, source } from "./contracts";

export function IntegrationAdmin() {
  const user = useIdentity().data!;
  return <IntegrationSurface key={`${user.id}:${user.organization_id}`} />;
}
function IntegrationSurface() {
  return (
    <section aria-label="Journey automation and integrations" className="operations-integration-grid">
        <PolicyEditor />
        <SourceManager />
        <TimerOperations />
        <Quarantine />
    </section>
  );
}
function PolicyEditor() {
  const org = useIdentity().data!.organization_id!;
  const current = useLiveQuery(org, "orchestration/policy", policy);
  const roles = useChoices(org, "workforce/roles", teamRole);
  const choices =
    roles.data?.pages
      .flatMap((p) => p.items)
      .filter((r) => r.active && r.capabilities.includes("tasks")) ?? [];
  return (
    <Panel title="Approved result-review routing" icon="shield">
      <QueryState query={current} />
      <ChoiceLoader query={roles} />
      {current.data && (
        <>
          {!current.data.feature_enabled && (
            <p className="mb-4">
              Platform activation is pending. Prepare the approved routing
              policy here.
            </p>
          )}
          <ActionForm
            key={current.data.version}
            scope={org}
            path="orchestration/policy"
            method="PUT"
            label="Save approved routing policy"
            body={(form) => ({
              expected_version: current.data!.version,
              enabled: form.has("enabled"),
              approved: form.has("approved"),
              definition: {
                target_role_id: value(form, "target_role_id"),
                specialty: value(form, "specialty"),
                backup_role_id: value(form, "backup_role_id") || null,
                reminder_minutes: Number(value(form, "reminder_minutes")),
                max_result_age_minutes: Number(
                  value(form, "max_result_age_minutes"),
                ),
                max_reminders: Number(value(form, "max_reminders")),
              },
              reason: value(form, "reason"),
            })}
          >
            <label className="flex gap-2">
              <input
                type="checkbox"
                name="enabled"
                defaultChecked={current.data.enabled}
              />
              Enable this facility policy
            </label>
            <Field
              name="target_role_id"
              label="Result-review team"
              defaultValue={
                current.data.policy?.definition.target_role_id ?? ""
              }
            >
              <option value="">Choose responsible team</option>
              {choices.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Field>
            <Field
              name="backup_role_id"
              label="Approved backup team"
              required={false}
              defaultValue={
                current.data.policy?.definition.backup_role_id ?? ""
              }
            >
              <option value="">No backup notification</option>
              {choices.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Field>
            <Field
              name="specialty"
              label="Approved specialty code"
              required={false}
              maxLength={40}
              defaultValue={current.data.policy?.definition.specialty ?? ""}
            />
            <Field
              name="max_result_age_minutes"
              label="Maximum lab-result age at intake (minutes)"
              type="number"
              min={1}
              max={43200}
              defaultValue={
                current.data.policy
                  ? String(
                      current.data.policy.definition.max_result_age_minutes,
                    )
                  : ""
              }
            />
            <div className="grid grid-cols-2 gap-4">
              <Field
                name="reminder_minutes"
                type="number"
                label="Reminder interval (minutes)"
                min={1}
                max={1440}
                defaultValue={String(
                  current.data.policy?.definition.reminder_minutes ?? 30,
                )}
              />
              <Field
                name="max_reminders"
                type="number"
                label="Maximum reminders"
                min={0}
                max={3}
                defaultValue={String(
                  current.data.policy?.definition.max_reminders ?? 0,
                )}
              />
            </div>
            <label className="flex gap-2">
              <input type="checkbox" name="approved" required />I approve this
              operational routing and reminder policy.
            </label>
            <Field
              name="reason"
              label="Approval reason"
              minLength={10}
              maxLength={500}
            />
          </ActionForm>
        </>
      )}
    </Panel>
  );
}
function SourceManager() {
  const org = useIdentity().data!.organization_id!;
  const [offset, setOffset] = useState(0),
    [mappingSource, setMappingSource] = useState("");
  const query = useLiveQuery(
    org,
    `integrations/sources?offset=${offset}&limit=9`,
    sources,
  );
  return (
    <Panel title="Laboratory integration sources" icon="connect">
      <QueryState query={query} />
      <div className="max-h-[430px] overflow-auto space-y-3" tabIndex={0} role="region" aria-label="Integration sources">
        {query.data && !query.data.items.length && <p className="operations-empty">No laboratory sources registered.</p>}
        {query.data?.items.slice(0, 8).map((row) => (
          <div key={row.id} className="rounded-xl border border-border p-4">
            <div className="flex justify-between">
              <strong>{row.name}</strong>
              <Status value={row.active ? "active" : "disabled"} />
            </div>
            <p className="break-all">
              {row.code} · Source ID {row.id}
            </p>
            <details className="mt-3">
              <summary className="cursor-pointer">Manage source</summary>
              <SourceEdit key={row.version} row={row} />
            </details>
            <button
              type="button"
              className="mt-3 text-teal-dark underline"
              onClick={() => setMappingSource(row.id)}
            >
              Approve patient mapping
            </button>
          </div>
        ))}
      </div>
      <Pager
        offset={offset}
        count={Math.min(query.data?.items.length ?? 0, 8)}
        size={8}
        hasMore={(query.data?.items.length ?? 0) > 8}
        change={setOffset}
      />
      <details>
        <summary className="cursor-pointer font-semibold">
          Register source
        </summary>
        <ActionForm
          scope={org}
          path="integrations/sources"
          label="Register integration source"
          body={(form) => ({
            code: value(form, "code"),
            name: value(form, "name"),
            signing_secret: value(form, "secret"),
            reason: value(form, "reason"),
          })}
        >
          <Field
            name="code"
            label="Source code"
            pattern="[a-z][a-z0-9_-]{1,39}"
          />
          <Field name="name" label="Source name" maxLength={120} />
          <Field
            name="secret"
            label="Independent integration signing key"
            type="password"
            minLength={32}
            maxLength={256}
            autoComplete="new-password"
          />
          <Field
            name="reason"
            label="Registration reason"
            minLength={10}
            maxLength={500}
          />
        </ActionForm>
      </details>
      {mappingSource && (
        <details open key={mappingSource} className="mt-5">
          <summary className="font-semibold">
            Approve patient / encounter mapping
          </summary>
          <p className="my-3">
            Use verified internal IDs and the exact identifiers from this
            source. Existing mappings are immutable.
          </p>
          <ActionForm
            scope={org}
            path={`integrations/sources/${mappingSource}/mappings`}
            label="Approve verified mapping"
            onSuccess={() => setMappingSource("")}
            body={(form) => ({
              external_patient: value(form, "external_patient"),
              external_encounter: value(form, "external_encounter"),
              patient_id: value(form, "patient_id"),
              encounter_id: value(form, "encounter_id"),
              approved: form.has("approved"),
              reason: value(form, "reason"),
            })}
          >
            <Field
              name="external_patient"
              label="Source patient identifier"
              maxLength={160}
            />
            <Field
              name="external_encounter"
              label="Source encounter identifier"
              maxLength={160}
            />
            <Field name="patient_id" label="CCU360 internal patient UUID" />
            <Field name="encounter_id" label="CCU360 internal journey UUID" />
            <label className="flex gap-2">
              <input type="checkbox" name="approved" required />I verified that
              both identifiers refer to this patient and journey.
            </label>
            <Field
              name="reason"
              label="Mapping evidence reference"
              minLength={10}
              maxLength={500}
            />
          </ActionForm>
        </details>
      )}
    </Panel>
  );
}
function SourceEdit({ row }: { row: z.infer<typeof source> }) {
  const org = useIdentity().data!.organization_id!;
  return (
    <ActionForm
      scope={org}
      path={`integrations/sources/${row.id}`}
      method="PUT"
      label="Save source controls"
      body={(form) => ({
        expected_version: row.version,
        active: form.has("active"),
        ...(value(form, "secret")
          ? { signing_secret: value(form, "secret") }
          : {}),
        reason: value(form, "reason"),
      })}
    >
      <label className="flex gap-2">
        <input type="checkbox" name="active" defaultChecked={row.active} />
        Allow authenticated event intake
      </label>
      <Field
        name="secret"
        label="Replacement signing key (optional)"
        required={false}
        type="password"
        minLength={32}
        maxLength={256}
        autoComplete="new-password"
      />
      <Field
        name="reason"
        label="Change reason"
        minLength={10}
        maxLength={500}
      />
    </ActionForm>
  );
}
function Quarantine() {
  const org = useIdentity().data!.organization_id!;
  const [offset, setOffset] = useState(0);
  const query = useLiveQuery(
    org,
    `integrations/quarantine?offset=${offset}&limit=9`,
    quarantines,
    true,
    15000,
  );
  return (
    <Panel title="Integration quarantine" icon="shield">
      <QueryState query={query} />
      <div className="max-h-[550px] overflow-auto space-y-4" tabIndex={0} role="region" aria-label="Integration quarantine records">
        {query.data?.items.slice(0, 8).map((row) => (
          <article key={row.id} className="rounded-xl border border-border p-4">
            <strong>{row.decision.replaceAll("_", " ")}</strong>
            <p>
              {row.status} · source revision {row.source_revision} ·{" "}
              {stamp(row.received_at)}
            </p>
            <p className="break-all">Event {row.id}</p>
            {[
              "quarantined_mapping_missing",
              "quarantined_policy_unavailable",
              "quarantined_receiving_team_unavailable",
            ].includes(row.decision) && (
              <details className="mt-3">
                <summary className="cursor-pointer">
                  Release after verification
                </summary>
                <ActionForm
                  scope={org}
                  path={`integrations/quarantine/${row.id}/release`}
                  label="Revalidate and release"
                  body={(form) => ({
                    approved: form.has("approved"),
                    reason: value(form, "reason"),
                  })}
                >
                  <label className="flex gap-2">
                    <input type="checkbox" name="approved" required />
                    The source identifiers and routing are verified.
                  </label>
                  <Field
                    name="reason"
                    label="Review evidence reference"
                    minLength={10}
                    maxLength={500}
                  />
                </ActionForm>
              </details>
            )}
          </article>
        ))}
        {query.data && !query.data.items.length && (
          <p>No quarantined source events.</p>
        )}
      </div>
      <Pager
        offset={offset}
        count={Math.min(query.data?.items.length ?? 0, 8)}
        size={8}
        hasMore={(query.data?.items.length ?? 0) > 8}
        change={setOffset}
      />
    </Panel>
  );
}

function TimerOperations() {
  const org = useIdentity().data!.organization_id!;
  const [offset, setOffset] = useState(0);
  const schema = z.object({
    items: z.array(
      z.object({
        id: z.string(),
        state: z.string(),
        version: z.number(),
        attempts: z.number(),
        failures: z.number(),
        due_at: z.string(),
        last_code: z.string().nullable(),
      }),
    ),
  });
  const query = useLiveQuery(
    org,
    `orchestration/timers?offset=${offset}&limit=9`,
    schema,
    true,
    15000,
  );
  return (
    <Panel title="Workflow timer operations" icon="shield">
      <QueryState query={query} />
      <div className="max-h-[430px] overflow-auto space-y-3" tabIndex={0} role="region" aria-label="Workflow timer records">
        {query.data && !query.data.items.length && <p className="operations-empty">No workflow timers to manage.</p>}
        {query.data?.items.slice(0, 8).map((timer) => (
          <article
            className="rounded-xl border border-border p-4"
            key={timer.id}
          >
            <div className="flex justify-between">
              <Status value={timer.state} />
              <span>
                Attempts {timer.attempts} · recoveries {timer.failures}
              </span>
            </div>
            <p>Due {stamp(timer.due_at)}</p>
            {timer.last_code && <p>{timer.last_code.replaceAll("_", " ")}</p>}
            {timer.state === "blocked" && (
              <ActionForm
                key={timer.version}
                scope={org}
                path={`orchestration/timers/${timer.id}/retry`}
                label="Authorize timer retry"
                body={(form) => ({
                  expected_version: timer.version,
                  reason: value(form, "reason"),
                })}
              >
                <Field
                  name="reason"
                  label="Recovery evidence reference"
                  minLength={10}
                  maxLength={500}
                />
              </ActionForm>
            )}
          </article>
        ))}
      </div>
      <Pager
        offset={offset}
        count={Math.min(query.data?.items.length ?? 0, 8)}
        size={8}
        hasMore={(query.data?.items.length ?? 0) > 8}
        change={setOffset}
      />
    </Panel>
  );
}
