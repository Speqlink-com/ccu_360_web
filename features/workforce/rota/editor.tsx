"use client";
import { useState } from "react";
import { z } from "zod";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { buttonClasses } from "@/lib/presentation";
import { SideDrawer } from "@/components/ui/side-drawer";
import { employee } from "@/lib/api/identity-contract";
import { teamRole } from "@/features/live/journey-contract";
import {
  ActionButton,
  ActionForm,
  Field,
  Notice,
  Pager,
  QueryState,
  stamp,
  value,
} from "@/features/live/shared";
import { ChoiceLoader, useChoices } from "@/features/live/choices";
import { draftSchema, slotSchema, type Definition } from "./contract";
import { localInput, inZone } from "./time";
import { ImportForm } from "./import-form";
export function RotaEditor({
  id,
  headVersion,
  publishing,
  importing,
  close,
}: {
  id: string;
  headVersion: number;
  publishing: boolean;
  importing: boolean;
  close: () => void;
}) {
  const org = useIdentity().data!.organization_id!;
  const query = useLiveQuery(org, `workforce/rota/drafts/${id}`, draftSchema);
  return (
    <SideDrawer
      title="Rota editor"
      subtitle={query.data?.name ?? "Loading draft"}
      eyebrow="WORKFORCE"
      closeLabel="Close rota editor"
      onClose={close}
    >
      <QueryState query={query} />
      {query.data && (
        <DraftEditor
          key={query.data.version}
          draft={query.data}
          headVersion={headVersion}
          publishing={publishing}
          importing={importing}
          close={close}
        />
      )}
    </SideDrawer>
  );
}

function DraftEditor({
  draft,
  headVersion,
  publishing,
  importing,
  close,
}: {
  draft: z.infer<typeof draftSchema>;
  headVersion: number;
  publishing: boolean;
  importing: boolean;
  close: () => void;
}) {
  const org = useIdentity().data!.organization_id!;
  const [definition, setDefinition] = useState<Definition>(draft.definition);
  const [name, setName] = useState(draft.name);
  const [editing, setEditing] = useState<z.infer<typeof slotSchema> | null>(
    null,
  );
  const [slotOffset, setSlotOffset] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [localError, setLocalError] = useState<Error | null>(null);
  const roles = useChoices(org, "workforce/roles", teamRole);
  const people = useChoices(org, `identity/providers/${org}/members`, employee);
  const allPeople =
    people.data?.pages
      .flatMap((p) => p.items)
      .filter((p) => p.status === "active" && p.role !== "provider_admin") ??
    [];
  const allRoles =
    roles.data?.pages.flatMap((p) => p.items).filter((p) => p.active) ?? [];
  const labels = new Map(allPeople.map((p) => [p.id, p.display_name]));
  const set = (next: Definition) => {
    setDefinition(next);
    setDirty(true);
    setLocalError(null);
  };
  return (
    <div className="space-y-5">
      <div className="live-field">
        <label htmlFor="rota-name">Rota name</label>
        <input
          id="rota-name"
          value={name}
          maxLength={120}
          onChange={(e) => {
            setName(e.target.value);
            setDirty(true);
          }}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="live-field">
          <label htmlFor="rota-zone">Facility timezone</label>
          <input
            id="rota-zone"
            value={definition.timezone}
            onChange={(e) => set({ ...definition, timezone: e.target.value })}
          />
        </div>
        <div className="live-field">
          <label htmlFor="rota-lead">Handover lead (minutes)</label>
          <input
            id="rota-lead"
            type="number"
            min={5}
            max={240}
            value={definition.handover_lead_minutes}
            onChange={(e) =>
              set({
                ...definition,
                handover_lead_minutes: Number(e.target.value),
              })
            }
          />
        </div>
      </div>
      <section className="rounded-xl border border-border p-4 space-y-3">
        <h3>Shift codes</h3>
        {definition.shift_codes.map((s, index) => (
          <div
            className="flex flex-wrap items-center justify-between gap-2"
            key={s.code}
          >
            <strong>
              {s.code} · {s.label}
            </strong>
            <button
              className={buttonClasses.secondarySmall}
              type="button"
              onClick={() =>
                set({
                  ...definition,
                  shift_codes: definition.shift_codes.filter(
                    (_, i) => i !== index,
                  ),
                })
              }
            >
              Remove
            </button>
          </div>
        ))}
        <form
          className="live-form"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const code = value(data, "code").toUpperCase();
            if (definition.shift_codes.some((c) => c.code === code))
              return setLocalError(
                new Error("This shift code already exists."),
              );
            set({
              ...definition,
              shift_codes: [
                ...definition.shift_codes,
                { code, label: value(data, "label") },
              ],
            });
            e.currentTarget.reset();
          }}
        >
          <Field
            name="code"
            label="Code"
            maxLength={40}
            pattern="[A-Za-z0-9][A-Za-z0-9_-]{0,39}"
          />
          <Field name="label" label="Meaning" minLength={2} maxLength={120} />
          <button className={buttonClasses.secondary} type="submit">
            Add shift code
          </button>
        </form>
      </section>
      <section className="rounded-xl border border-border p-4 space-y-3">
        <h3>Specialties & qualifications</h3>
        {definition.specialties.map((s, index) => (
          <div key={s.code} className="space-y-2">
            <strong>
              {s.code} · {s.label}
            </strong>
            <p>
              {s.qualified_membership_ids
                .map((id) => labels.get(id) ?? "Employee")
                .join(", ")}
            </p>
            <button
              type="button"
              className={buttonClasses.secondarySmall}
              onClick={() =>
                set({
                  ...definition,
                  specialties: definition.specialties.filter(
                    (_, i) => i !== index,
                  ),
                })
              }
            >
              Remove specialty
            </button>
          </div>
        ))}
        <form
          className="live-form"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const code = value(data, "code").toUpperCase();
            if (definition.specialties.some((c) => c.code === code))
              return setLocalError(
                new Error("This specialty code already exists."),
              );
            set({
              ...definition,
              specialties: [
                ...definition.specialties,
                {
                  code,
                  label: value(data, "label"),
                  qualified_membership_ids: data
                    .getAll("qualified")
                    .map(String),
                },
              ],
            });
            e.currentTarget.reset();
          }}
        >
          <Field
            name="code"
            label="Specialty code"
            maxLength={40}
            pattern="[A-Za-z0-9][A-Za-z0-9_-]{0,39}"
          />
          <Field
            name="label"
            label="Specialty name"
            minLength={2}
            maxLength={120}
          />
          <fieldset className="max-h-44 overflow-auto space-y-2">
            <legend>Qualified employees</legend>
            {allPeople.map((p) => (
              <label key={p.id} className="flex gap-2">
                <input type="checkbox" name="qualified" value={p.id} />
                {p.display_name}
              </label>
            ))}
          </fieldset>
          <ChoiceLoader query={people} />
          <button className={buttonClasses.secondary} type="submit">
            Add specialty
          </button>
        </form>
      </section>
      <section className="space-y-3">
        <h3>Duty intervals · {definition.slots.length}</h3>
        <p className="account-card-note">
          Enter times in your browser timezone. Saved offsets use the facility
          timezone.
        </p>
        <ChoiceLoader query={roles} />
        <ChoiceLoader query={people} />
        <div className="max-h-80 overflow-auto space-y-2">
          {definition.slots.slice(slotOffset, slotOffset + 8).map((s) => (
            <div key={s.key} className="rounded-lg border border-border p-3">
              <strong>
                {labels.get(s.membership_id) ?? "Employee"} · {s.shift_code}
              </strong>
              <p>
                {s.kind.replaceAll("_", " ")} · {stamp(s.starts_at)} –{" "}
                {stamp(s.ends_at)}
              </p>
              {s.replaces_key && <small>Approved substitute</small>}
              <div className="flex gap-2 mt-2">
                <button
                  type="button"
                  className={buttonClasses.secondarySmall}
                  onClick={() => setEditing(s)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className={buttonClasses.secondarySmall}
                  onClick={() => {
                    set({
                      ...definition,
                      slots: definition.slots.filter((v) => v.key !== s.key),
                    });
                    setSlotOffset(0);
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
        <Pager
          offset={slotOffset}
          count={Math.min(Math.max(0, definition.slots.length - slotOffset), 8)}
          size={8}
          hasMore={slotOffset + 8 < definition.slots.length}
          change={setSlotOffset}
        />
        <form
          key={editing?.key ?? "new-slot"}
          className="live-form rounded-xl border border-border p-4"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              const data = new FormData(e.currentTarget);
              const kind = value(data, "kind") as z.infer<
                typeof slotSchema
              >["kind"];
              const role = allRoles.find(
                (r) => r.id === value(data, "role_id"),
              );
              const slot = {
                key: editing?.key ?? crypto.randomUUID(),
                membership_id: value(data, "membership_id"),
                kind,
                shift_code: value(data, "shift_code"),
                role_id: kind === "leave" ? null : (role?.id ?? null),
                department_id:
                  kind === "leave" ? null : (role?.department_id ?? null),
                specialty: kind === "leave" ? "" : value(data, "specialty"),
                starts_at: inZone(
                  value(data, "starts_at"),
                  definition.timezone,
                ),
                ends_at: inZone(value(data, "ends_at"), definition.timezone),
                replaces_key:
                  kind === "leave" ? null : value(data, "replaces_key") || null,
              };
              set({
                ...definition,
                slots: editing
                  ? definition.slots.map((s) =>
                      s.key === editing.key ? slot : s,
                    )
                  : [...definition.slots, slot],
              });
              setEditing(null);
              e.currentTarget.reset();
            } catch {
              setLocalError(new Error("Check the timezone and shift times."));
            }
          }}
        >
          <h4>{editing ? "Edit duty" : "Add duty or leave"}</h4>
          <Field
            name="membership_id"
            label="Employee"
            defaultValue={editing?.membership_id}
          >
            <option value="">Select employee</option>
            {allPeople.map((p) => (
              <option key={p.id} value={p.id}>
                {p.display_name}
              </option>
            ))}
          </Field>
          <Field
            name="kind"
            label="Coverage type"
            defaultValue={editing?.kind ?? "covering"}
          >
            <option value="covering">Covering team</option>
            <option value="on_call">Specialty on-call</option>
            <option value="backup">Approved backup</option>
            <option value="leave">Leave</option>
          </Field>
          <Field
            name="role_id"
            label="Care-team role (duties only)"
            defaultValue={editing?.role_id ?? ""}
            required={false}
          >
            <option value="">No duty role</option>
            {allRoles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Field>
          <Field
            name="shift_code"
            label="Shift code"
            defaultValue={editing?.shift_code}
          >
            <option value="">Select code</option>
            {definition.shift_codes.map((s) => (
              <option key={s.code} value={s.code}>
                {s.code} · {s.label}
              </option>
            ))}
          </Field>
          <Field
            name="specialty"
            label="Specialty"
            defaultValue={editing?.specialty ?? ""}
            required={false}
          >
            <option value="">General coverage</option>
            {definition.specialties.map((s) => (
              <option key={s.code} value={s.code}>
                {s.label}
              </option>
            ))}
          </Field>
          <Field
            name="starts_at"
            label="Starts at (your timezone)"
            type="datetime-local"
            defaultValue={editing ? localInput(editing.starts_at) : undefined}
          />
          <Field
            name="ends_at"
            label="Ends at (your timezone)"
            type="datetime-local"
            defaultValue={editing ? localInput(editing.ends_at) : undefined}
          />
          <Field
            name="replaces_key"
            label="Substitutes for"
            defaultValue={editing?.replaces_key ?? ""}
            required={false}
          >
            <option value="">No substitution</option>
            {definition.slots
              .filter(
                (s) =>
                  s.key !== editing?.key &&
                  s.kind !== "leave" &&
                  !s.replaces_key,
              )
              .map((s) => (
                <option key={s.key} value={s.key}>
                  {labels.get(s.membership_id) ?? "Employee"} · {s.shift_code} ·{" "}
                  {stamp(s.starts_at)}
                </option>
              ))}
          </Field>
          <button type="submit" className={buttonClasses.secondary}>
            {editing ? "Update duty" : "Add duty"}
          </button>
          {editing && (
            <button
              type="button"
              className={buttonClasses.secondary}
              onClick={() => setEditing(null)}
            >
              Cancel edit
            </button>
          )}
        </form>
      </section>
      <Notice error={localError} />
      <ActionForm
        scope={org}
        path={`workforce/rota/drafts/${draft.id}`}
        method="PUT"
        label="Save draft"
        body={(data) => ({
          name,
          definition,
          expected_version: draft.version,
          reason: value(data, "reason"),
        })}
      >
        <Field
          name="reason"
          label="Change reason"
          minLength={10}
          maxLength={500}
        />
      </ActionForm>
      {dirty && (
        <p role="status">Save changes before importing or publishing.</p>
      )}
      {!dirty && (
        <>
          <ImportForm draft={draft} enabled={importing} />
          <ActionForm
            scope={org}
            path={`workforce/rota/drafts/${draft.id}/publish`}
            label="Approve & publish rota"
            disabled={!publishing}
            body={(data) => ({
              expected_version: draft.version,
              expected_head_version: headVersion,
              approved: true,
              reason: value(data, "reason"),
            })}
            onSuccess={close}
            successMessage="Rota published."
          >
            <Field
              name="reason"
              label="Approval reason"
              minLength={10}
              maxLength={500}
            />
            {!publishing && (
              <p>Rota publication is awaiting server activation.</p>
            )}
            <p>
              Publication replaces the active facility schedule. Care-team
              permissions are preserved.
            </p>
          </ActionForm>
        </>
      )}
      <ActionButton
        scope={org}
        path={`workforce/rota/drafts/${draft.id}`}
        method="DELETE"
        body={{
          expected_version: draft.version,
          reason: "Archived unused rota draft from workforce editor",
        }}
        confirm="Archive this draft? Published schedules remain available."
        onSuccess={close}
      >
        Archive draft
      </ActionButton>
    </div>
  );
}
