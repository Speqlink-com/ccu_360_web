"use client";
import { useState } from "react";
import { SideDrawer } from "@/components/ui/side-drawer";
import { Field, Notice, value } from "@/features/live/shared";
import { buttonClasses } from "@/lib/presentation";
import type { Definition } from "./contract";
import {
  type Duty,
  type RotaPerson,
  dutyKinds,
  validateDuty,
} from "./calendar";
import { facilityInput, fromFacilityInput } from "./time";
export function DutyDrawer({
  definition,
  people,
  roles,
  selected,
  save,
  remove,
  close,
}: {
  definition: Definition;
  people: RotaPerson[];
  roles: { id: string; name: string; department_id: string }[];
  selected: { slot?: Duty; person?: string; day?: string };
  save: (slot: Duty) => void;
  remove: (key: string) => void;
  close: () => void;
}) {
  const { slot, person, day } = selected;
  const [kind, setKind] = useState<Duty["kind"]>(slot?.kind ?? "covering");
  const [replaces, setReplaces] = useState(slot?.replaces_key ?? "");
  const source =
    (kind === "backup" &&
      definition.slots.find((duty) => duty.key === replaces)) ||
    slot;
  const [error, setError] = useState<Error | null>(null);
  return (
    <SideDrawer
      title={slot ? "Edit duty" : "Schedule a duty"}
      subtitle={
        people.find((p) => p.id === (slot?.membership_id ?? person))
          ?.display_name ?? "Assign a shift, on-call duty or leave"
      }
      eyebrow="ROTA / DUTY"
      closeLabel="Close duty"
      className="rota-duty-drawer"
      onClose={close}
    >
      <form
        className="live-form rota-duty-form"
        onChange={(event) => {
          if (
            event.target instanceof HTMLSelectElement &&
            event.target.name === "replaces_key"
          )
            setReplaces(event.target.value);
          setError(null);
        }}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          try {
            const role = roles.find((r) => r.id === value(data, "role_id"));
            const next: Duty = {
              key: slot?.key ?? crypto.randomUUID(),
              membership_id: value(data, "membership_id"),
              kind,
              shift_code: value(data, "shift_code"),
              role_id: kind === "leave" ? null : (role?.id ?? null),
              department_id:
                kind === "leave" ? null : (role?.department_id ?? null),
              specialty: kind === "leave" ? "" : value(data, "specialty"),
              starts_at: fromFacilityInput(
                value(data, "starts_at"),
                definition.timezone,
                source?.starts_at,
              ),
              ends_at: fromFacilityInput(
                value(data, "ends_at"),
                definition.timezone,
                source?.ends_at,
              ),
              replaces_key:
                kind === "backup" ? value(data, "replaces_key") || null : null,
            };
            const problem = validateDuty(next, definition);
            if (problem) {
              setError(new Error(problem));
              return;
            }
            save(next);
            close();
          } catch (cause) {
            setError(
              cause instanceof Error
                ? cause
                : new Error("Check the duty dates and facility timezone."),
            );
          }
        }}
      >
        <Field
          name="membership_id"
          label="Staff member"
          defaultValue={slot?.membership_id ?? person}
        >
          <option value="">Choose staff</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.display_name}
            </option>
          ))}
        </Field>
        <fieldset className="rota-kind-picker">
          <legend>Duty type</legend>
          {Object.entries(dutyKinds).map(([key, item]) => (
            <label key={key} className={`tone-${item.tone}`}>
              <input
                type="radio"
                name="kind"
                value={key}
                checked={kind === key}
                onChange={() => {
                  setKind(key as Duty["kind"]);
                  if (key !== "backup") setReplaces("");
                }}
              />
              {item.label}
            </label>
          ))}
        </fieldset>
        <Field
          key={`shift-${source?.key ?? "new"}`}
          name="shift_code"
          label="Shift code"
          defaultValue={source?.shift_code}
        >
          <option value="">Choose a shift</option>
          {definition.shift_codes.map((s) => (
            <option key={s.code} value={s.code}>
              {s.code} · {s.label}
            </option>
          ))}
        </Field>
        {!definition.shift_codes.length && (
          <p className="rota-form-note">
            Add shift codes in Schedule setup before assigning a duty.
          </p>
        )}
        {kind !== "leave" && (
          <Field
            key={`role-${source?.key ?? "new"}`}
            name="role_id"
            label="Care-team role"
            defaultValue={source?.role_id ?? ""}
          >
            <option value="">Choose care team</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Field>
        )}
        {kind !== "leave" && (
          <Field
            key={`specialty-${source?.key ?? "new"}`}
            name="specialty"
            label={kind === "on_call" ? "On-call specialty" : "Specialty"}
            required={kind === "on_call"}
            defaultValue={source?.specialty ?? ""}
          >
            <option value="">General coverage</option>
            {definition.specialties.map((s) => (
              <option key={s.code} value={s.code}>
                {s.label}
              </option>
            ))}
          </Field>
        )}
        <div className="rota-form-pair">
          <Field
            key={`starts-${source?.key ?? "new"}`}
            name="starts_at"
            label="Starts · facility time"
            type="datetime-local"
            defaultValue={
              source
                ? facilityInput(source.starts_at, definition.timezone)
                : day
                  ? `${day}T08:00`
                  : undefined
            }
          />
          <Field
            key={`ends-${source?.key ?? "new"}`}
            name="ends_at"
            label="Ends · facility time"
            type="datetime-local"
            defaultValue={
              source
                ? facilityInput(source.ends_at, definition.timezone)
                : day
                  ? `${day}T17:00`
                  : undefined
            }
          />
        </div>
        <p className="rota-form-note">
          All duty times use the facility timezone: {definition.timezone}.
        </p>
        {kind === "backup" && (
          <Field
            name="replaces_key"
            label="Covering for"
            required={false}
            defaultValue={replaces}
          >
            <option value="">Additional backup</option>
            {definition.slots
              .filter(
                (s) =>
                  s.key !== slot?.key &&
                  s.kind !== "leave" &&
                  !s.replaces_key &&
                  !definition.slots.some(
                    (other) =>
                      other.key !== slot?.key && other.replaces_key === s.key,
                  ),
              )
              .map((s) => (
                <option key={s.key} value={s.key}>
                  {people.find((p) => p.id === s.membership_id)?.display_name ??
                    "Staff"}{" "}
                  · {s.shift_code} ·{" "}
                  {facilityInput(s.starts_at, definition.timezone).replace(
                    "T",
                    " ",
                  )}
                </option>
              ))}
          </Field>
        )}
        <Notice error={error} />
        <div className="rota-drawer-actions">
          <button type="submit" className={buttonClasses.primary}>
            {slot ? "Update duty" : "Add to schedule"}
          </button>
          {slot && (
            <button
              type="button"
              className="rota-danger-button"
              onClick={() => {
                if (
                  window.confirm(
                    "Remove this duty from the draft? Save the draft to apply the change.",
                  )
                ) {
                  remove(slot.key);
                  close();
                }
              }}
            >
              Remove duty
            </button>
          )}
        </div>
      </form>
    </SideDrawer>
  );
}
