"use client";
import Link from "next/link";
import { useState } from "react";
import { z } from "zod";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { buttonClasses } from "@/lib/presentation";
import {
  ActionButton,
  ActionForm,
  Field,
  Pager,
  Panel,
  QueryState,
  stamp,
  value,
} from "./shared";
import { ChoiceLoader, useChoices } from "./choices";

const ownSchedule = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      shift_code: z.string(),
      kind: z.string(),
      starts_at: z.string(),
      ends_at: z.string(),
      handover_due: z.boolean().optional(),
    }),
  ),
  schedule_grants_access: z.boolean(),
});
const handovers = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      encounter_id: z.string(),
      created_at: z.string(),
      expires_at: z.string(),
      acknowledged_at: z.string().nullable(),
    }),
  ),
});
export function ShiftCoverage() {
  const org = useIdentity().data!.organization_id!;
  const [offset, setOffset] = useState(0),
    [handoverOffset, setHandoverOffset] = useState(0);
  const schedule = useLiveQuery(
    org,
    `workforce/rota/mine?offset=${offset}&limit=5`,
    ownSchedule,
    true,
    60_000,
  );
  const inbox = useLiveQuery(
    org,
    `workforce/handovers?offset=${handoverOffset}&limit=5`,
    handovers,
    true,
    30_000,
  );
  return (
    <div className="grid gap-5 lg:grid-cols-2 mb-6">
      <Panel title="My scheduled duties" icon="clock">
        <QueryState query={schedule} />
        <div className="max-h-64 overflow-auto space-y-3">
          {schedule.data?.items.slice(0, 4).map((s) => (
            <div key={s.id} className="rounded-lg border border-border p-3">
              <strong>
                {s.shift_code} · {s.kind.replaceAll("_", " ")}
              </strong>
              <p>
                {stamp(s.starts_at)} – {stamp(s.ends_at)}
              </p>
              {s.handover_due && <small>Handover window open</small>}
            </div>
          ))}
          {schedule.data && !schedule.data.items.length && (
            <p>No upcoming published duties.</p>
          )}
        </div>
        <Pager
          offset={offset}
          size={4}
          count={Math.min(schedule.data?.items.length ?? 0, 4)}
          hasMore={(schedule.data?.items.length ?? 0) > 4}
          change={setOffset}
        />
      </Panel>
      <Panel title="Incoming handovers" icon="connect">
        <QueryState query={inbox} />
        <div className="max-h-64 overflow-auto space-y-3">
          {inbox.data?.items.slice(0, 4).map((h) => (
            <div
              key={h.id}
              className="rounded-lg border border-border p-3 space-y-2"
            >
              <p>Requested {stamp(h.created_at)}</p>
              <Link
                className={buttonClasses.secondarySmall}
                href={`/dashboard/patients/${h.encounter_id}`}
              >
                Open ledger
              </Link>
              {h.acknowledged_at ? (
                <p>Acknowledged {stamp(h.acknowledged_at)}</p>
              ) : (
                <ActionButton
                  scope={org}
                  path={`workforce/handovers/${h.id}/acknowledge`}
                  successMessage="Handover acknowledged."
                  confirm="Confirm you have reviewed this handover? Section claims are managed separately in the team queue."
                >
                  Acknowledge handover
                </ActionButton>
              )}
            </div>
          ))}
          {inbox.data && !inbox.data.items.length && (
            <p>No incoming handovers.</p>
          )}
        </div>
        <Pager
          offset={handoverOffset}
          size={4}
          count={Math.min(inbox.data?.items.length ?? 0, 4)}
          hasMore={(inbox.data?.items.length ?? 0) > 4}
          change={setHandoverOffset}
        />
      </Panel>
    </div>
  );
}
const colleague = z.object({
  membership_id: z.string(),
  display_name: z.string(),
  profession: z.string(),
});
export function RequestTeamHandover({
  encounterId,
  roles,
}: {
  encounterId: string;
  roles: { id: string; name: string; capabilities: string[] }[];
}) {
  const org = useIdentity().data!.organization_id!;
  const [clientId, setClientId] = useState(() => crypto.randomUUID());
  const colleagues = useChoices(org, "communication/colleagues", colleague);
  const items = colleagues.data?.pages.flatMap((p) => p.items) ?? [];
  const managerRoles = roles.filter((role) =>
    role.capabilities.includes("care_manage"),
  );
  const responsible = useLiveQuery(
    org,
    `workforce/cases/${encounterId}/responsible`,
    z.object({
      items: z.array(
        z.object({
          id: z.string(),
          membership_id: z.string(),
          role_id: z.string(),
          ends_at: z.string(),
        }),
      ),
    }),
    managerRoles.length > 0,
  );
  if (!roles.length) return null;
  return (
    <details className="rounded-xl border border-border bg-surface p-4 my-4">
      <summary className="font-semibold cursor-pointer">
        Request team handover
      </summary>
      <ActionForm
        scope={org}
        path={`workforce/cases/${encounterId}/handovers`}
        label="Request handover"
        successMessage="Incoming employee notified in their handover inbox."
        onSuccess={() => setClientId(crypto.randomUUID())}
        body={(data) => ({
          client_id: clientId,
          incoming_id: value(data, "incoming_id"),
          role_id: value(data, "role_id"),
        })}
      >
        <Field name="incoming_id" label="Incoming employee">
          <option value="">Select employee</option>
          {items.map((p) => (
            <option key={p.membership_id} value={p.membership_id}>
              {p.display_name} · {p.profession}
            </option>
          ))}
        </Field>
        <ChoiceLoader query={colleagues} />
        <Field name="role_id" label="Your care-team role">
          <option value="">Select your team</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </Field>
      </ActionForm>
      {managerRoles.length > 0 && (
        <section className="border-t border-border mt-5 pt-4 space-y-3">
          <h3>Responsible employee</h3>
          <QueryState query={responsible} />
          {responsible.data?.items.map((row) => (
            <p key={row.id}>
              {items.find((p) => p.membership_id === row.membership_id)
                ?.display_name ?? "Assigned employee"}{" "}
              · {roles.find((r) => r.id === row.role_id)?.name ?? "Care team"} ·
              until {stamp(row.ends_at)}
            </p>
          ))}
          <ActionForm
            scope={org}
            path={`workforce/cases/${encounterId}/responsible`}
            label="Record responsibility"
            body={(data) => ({
              membership_id: value(data, "membership_id"),
              role_id: value(data, "role_id"),
              supersedes_id: value(data, "supersedes_id") || null,
              starts_at: new Date().toISOString(),
              ends_at: new Date(value(data, "ends_at")).toISOString(),
              reason: value(data, "reason"),
            })}
          >
            <Field name="membership_id" label="Responsible employee">
              <option value="">Select employee</option>
              {items.map((p) => (
                <option key={p.membership_id} value={p.membership_id}>
                  {p.display_name}
                </option>
              ))}
            </Field>
            <Field name="role_id" label="Responsible care team">
              <option value="">Select team</option>
              {managerRoles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </Field>
            <Field
              name="supersedes_id"
              label="Replace current assignment"
              required={false}
            >
              <option value="">New responsibility</option>
              {responsible.data?.items.map((row) => (
                <option key={row.id} value={row.id}>
                  {items.find((p) => p.membership_id === row.membership_id)
                    ?.display_name ?? "Current assignment"}{" "}
                  · {roles.find((r) => r.id === row.role_id)?.name}
                </option>
              ))}
            </Field>
            <Field
              name="ends_at"
              label="Responsible until"
              type="datetime-local"
            />
            <Field
              name="reason"
              label="Assignment or transfer reason"
              minLength={10}
              maxLength={500}
            />
          </ActionForm>
        </section>
      )}
    </details>
  );
}
