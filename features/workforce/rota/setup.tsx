"use client";
import { z } from "zod";
import { employee } from "@/lib/api/identity-contract";
import { buttonClasses } from "@/lib/presentation";
import { Field, value } from "@/features/live/shared";
import { inZone } from "./time";
import type { Definition } from "./contract";
export function RotaSetup({
  definition,
  name,
  setName,
  set,
  people,
  onError,
}: {
  definition: Definition;
  name: string;
  setName: (name: string) => void;
  set: (value: Definition) => void;
  people: z.infer<typeof employee>[];
  onError: (error: Error) => void;
}) {
  const allPeople = people;
  const labels = new Map(
    people.map((person) => [person.id, person.display_name]),
  );
  return (
    <div className="rota-setup">
      <div className="live-field">
        <label htmlFor="rota-name">Rota name</label>
        <input
          id="rota-name"
          value={name}
          maxLength={120}
          onChange={(e) => {
            setName(e.target.value);
          }}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="live-field">
          <label htmlFor="rota-zone">Facility timezone</label>
          <select
            id="rota-zone"
            value={definition.timezone}
            onChange={(e) => {
              const timezone = e.target.value;
              set({
                ...definition,
                timezone,
                slots: definition.slots.map((slot) => ({
                  ...slot,
                  starts_at: inZone(slot.starts_at, timezone),
                  ends_at: inZone(slot.ends_at, timezone),
                })),
              });
            }}
          >
            {[
              ...new Set([
                definition.timezone,
                "UTC",
                ...Intl.supportedValuesOf("timeZone"),
              ]),
            ]
              .sort()
              .map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
          </select>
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
              return onError(new Error("This shift code already exists."));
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
                .map((id) => labels.get(id) ?? "Staff")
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
              return onError(new Error("This specialty code already exists."));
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
            <legend>Qualified staff</legend>
            {allPeople.map((p) => (
              <label key={p.id} className="flex gap-2">
                <input type="checkbox" name="qualified" value={p.id} />
                {p.display_name}
              </label>
            ))}
          </fieldset>

          <button className={buttonClasses.secondary} type="submit">
            Add specialty
          </button>
        </form>
      </section>
    </div>
  );
}
