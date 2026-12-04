"use client";
import { useState } from "react";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { buttonClasses } from "@/lib/presentation";
import { SideDrawer } from "@/components/ui/side-drawer";
import { Icon } from "@/components/ui/icon";
import {
  ActionForm,
  Field,
  Pager,
  Panel,
  QueryState,
  stamp,
  value,
} from "@/features/live/shared";
import { draftSchema, listSchema, empty } from "./contract";
import { RotaEditor } from "./editor";
import { CoveragePanel, NotificationPolicyPanel } from "./coverage-policy";
export function RotaPanel() {
  const org = useIdentity().data!.organization_id!;
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const list = useLiveQuery(
    org,
    `workforce/rota?offset=${offset}&limit=9`,
    listSchema,
  );
  return (
    <div className="workforce-phase2">
      <Panel title="Rota & coverage" icon="clock">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <p>Publish approved shifts, leave and cover.</p>
          <button
            type="button"
            className={buttonClasses.primary}
            onClick={() => setCreating(true)}
          >
            <Icon name="plus" size={16} outline />
            New rota
          </button>
        </div>
        <QueryState query={list} />
        {list.data?.active_revision_id && (
          <p className="account-card-note">
            Published rota · revision {list.data.head_version}
          </p>
        )}
        <div className="max-h-[340px] overflow-auto space-y-3" tabIndex={0} role="region" aria-label="Rota drafts">
          {list.data?.items.slice(0, 8).map((row) => (
            <div
              className="rounded-xl border border-border bg-surface p-4 shadow-sm flex flex-wrap items-center justify-between gap-3"
              key={row.id}
            >
              <div>
                <strong>{row.name}</strong>
                <p>
                  {row.slots} duties · Draft v{row.version}
                </p>
                <small>{stamp(row.updated_at)}</small>
              </div>
              <button
                type="button"
                className={buttonClasses.secondary}
                onClick={() => setSelected(row.id)}
              >
                Edit rota
              </button>
            </div>
          ))}
          {list.data && !list.data.items.length && <p>No rota drafts yet.</p>}
        </div>
        <Pager
          offset={offset}
          count={Math.min(list.data?.items.length ?? 0, 8)}
          size={8}
          hasMore={(list.data?.items.length ?? 0) > 8}
          change={setOffset}
        />
      </Panel>
      <CoveragePanel />
      <NotificationPolicyPanel />
      {creating && (
        <SideDrawer
          title="New rota"
          subtitle="Start a scheduling draft"
          eyebrow="WORKFORCE"
          closeLabel="Close new rota"
          onClose={() => setCreating(false)}
        >
          <ActionForm
            scope={org}
            path="workforce/rota"
            label="Create draft"
            body={(data) => ({ name: value(data, "name"), definition: empty })}
            onSuccess={(result) => {
              setCreating(false);
              setSelected(draftSchema.parse(result).id);
            }}
          >
            <Field
              name="name"
              label="Rota name"
              minLength={2}
              maxLength={120}
            />
          </ActionForm>
        </SideDrawer>
      )}
      {selected && (
        <RotaEditor
          key={selected}
          id={selected}
          headVersion={list.data?.head_version ?? 0}
          publishing={list.data?.publishing_enabled ?? false}
          importing={list.data?.import_enabled ?? false}
          close={() => setSelected(null)}
        />
      )}
    </div>
  );
}
