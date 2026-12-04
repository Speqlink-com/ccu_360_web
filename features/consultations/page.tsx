"use client";
import { useState } from "react";
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";
import Link from "next/link";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { buttonClasses } from "@/lib/presentation";
import {
  Panel,
  QueryState,
  Status,
  stamp,
  Pager,
} from "@/features/live/shared";
import { capabilities, list, terminal } from "./contract";
import { ConsultationEditor, NewConsultation } from "./record";

export function ConsultationsPage({ encounterId }: { encounterId?: string }) {
  const identity = useIdentity().data!;
  return (
    <ConsultationWorkspace
      key={`${identity.id}:${identity.organization_id}:${encounterId ?? "all"}`}
      encounterId={encounterId}
    />
  );
}
function ConsultationWorkspace({ encounterId }: { encounterId?: string }) {
  const user = useIdentity().data!,
    org = user.organization_id!;
  // UI selections only. Clinical text and credentials stay out of shared/persisted stores.
  const [store] = useState(() =>
    createStore<{
      selected: string | null;
      activeOnly: boolean;
      set: (value: { selected?: string | null; activeOnly?: boolean }) => void;
    }>((set) => ({ selected: null, activeOnly: true, set })),
  );
  const ui = useStore(store);
  const [offset, setOffset] = useState(0),
    [creating, setCreating] = useState(false);
  const caps = useLiveQuery(org, "connect360/capabilities", capabilities);
  const records = useLiveQuery(
    org,
    `connect360/consultations?offset=${offset}&limit=9&active_only=${ui.activeOnly ? "1" : "0"}${encounterId ? `&encounter_id=${encounterId}` : ""}`,
    list,
    caps.data?.enabled ?? false,
    15_000,
  );
  const rows = records.data?.items
    .slice(0, 8)
    .filter((r) => !ui.activeOnly || !terminal.has(r.status));
  return (
    <div className="space-y-5">
      <QueryState query={caps} />
      {caps.data && !caps.data.enabled && (
        <Panel title="Consultations" icon="connect">
          <p>Structured consultations are awaiting platform activation.</p>
        </Panel>
      )}
      {caps.data?.enabled && (
        <Panel title="Consultation worklist" icon="connect">
          <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
            <label className="flex gap-2">
              <input
                type="checkbox"
                checked={ui.activeOnly}
                onChange={(e) => {
                  ui.set({ activeOnly: e.target.checked });
                  setOffset(0);
                }}
              />
              Active requests
            </label>
            {encounterId && caps.data.can_order && (
              <button
                type="button"
                className={buttonClasses.primary}
                onClick={() => setCreating(true)}
              >
                New consultation
              </button>
            )}
          </div>
          {!encounterId && caps.data.can_order && (
            <p className="mb-4 text-muted">
              Open a patient ledger to request a consultation.
            </p>
          )}
          <QueryState query={records} />
          <div className="max-h-[650px] overflow-auto space-y-3">
            {rows?.map((row) => (
              <article
                key={row.id}
                className="rounded-xl border border-border bg-surface shadow-sm p-5 flex flex-wrap justify-between items-start gap-3"
              >
                <div>
                  <h3 className="font-semibold">
                    {row.patient_name ?? "Patient journey"}
                  </h3>
                  <p>
                    {row.specialty || "Care-team consultation"} · Updated{" "}
                    {stamp(row.updated_at)}
                  </p>
                  {row.eta && <p>Review ETA {stamp(row.eta)}</p>}
                  <Link
                    href={`/dashboard/patients/${row.encounter_id}`}
                    className="text-teal-dark underline"
                  >
                    Patient ledger
                  </Link>
                </div>
                <div className="flex items-center gap-3">
                  <Status value={row.status} />
                  <button
                    type="button"
                    className={buttonClasses.secondary}
                    onClick={() => ui.set({ selected: row.id })}
                  >
                    Open request
                  </button>
                </div>
              </article>
            ))}
            {records.data && !rows?.length && (
              <p>No matching consultation requests on this page.</p>
            )}
          </div>
          <Pager
            offset={offset}
            count={Math.min(records.data?.items.length ?? 0, 8)}
            size={8}
            hasMore={(records.data?.items.length ?? 0) > 8}
            change={setOffset}
          />
        </Panel>
      )}
      {creating && encounterId && (
        <NewConsultation
          encounterId={encounterId}
          close={() => setCreating(false)}
          open={(id) => ui.set({ selected: id })}
        />
      )}
      {ui.selected && (
        <ConsultationEditor
          id={ui.selected}
          close={() => ui.set({ selected: null })}
        />
      )}
    </div>
  );
}
