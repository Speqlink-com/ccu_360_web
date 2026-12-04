"use client";
import { useMemo, useState } from "react";
import { Icon } from "@/components/ui/icon";
import type { Definition } from "./contract";
import {
  addDays,
  calendarDays,
  conflictingDuties,
  dutyKinds,
  facilityDate,
  movePeriod,
  type Duty,
  type RotaPerson,
} from "./calendar";

export function ScheduleBoard({
  definition,
  people,
  roles,
  add,
  edit,
  initialDate,
  loading = false,
  readOnly = false,
}: {
  definition: Definition;
  people: RotaPerson[];
  roles: { id: string; name: string }[];
  add: (person?: string, day?: string) => void;
  edit: (slot: Duty) => void;
  initialDate?: string;
  loading?: boolean;
  readOnly?: boolean;
}) {
  const [mode, setMode] = useState<"month" | "week">("month");
  const [anchor, setAnchor] = useState(
    () =>
      initialDate ??
      (definition.slots[0]
        ? facilityDate(definition.slots[0].starts_at, definition.timezone)
        : facilityDate(new Date(), definition.timezone)),
  );
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [kind, setKind] = useState("");
  const [layout, setLayout] = useState<"matrix" | "agenda">("matrix");
  const days = useMemo(() => calendarDays(anchor, mode), [anchor, mode]);
  const replaced = new Set(
    definition.slots.map((slot) => slot.replaces_key).filter(Boolean),
  );
  const indexed = useMemo(() => {
    const replaced = new Set(
      definition.slots.map((slot) => slot.replaces_key).filter(Boolean),
    );
    const cells = new Map<string, Duty[]>();
    const counts = new Map<string, number>();
    const coverage = new Map<string, Set<string>>();
    const slots: Duty[] = [];
    for (const slot of definition.slots) {
      if ((role && slot.role_id !== role) || (kind && slot.kind !== kind))
        continue;
      const start = facilityDate(slot.starts_at, definition.timezone);
      const end = facilityDate(
        new Date(Date.parse(slot.ends_at) - 1),
        definition.timezone,
      );
      if (start > days[days.length - 1] || end < days[0]) continue;
      slots.push(slot);
      counts.set(slot.membership_id, (counts.get(slot.membership_id) ?? 0) + 1);
      for (const day of days) {
        if (day < start || day > end) continue;
        const key = slot.membership_id + ":" + day;
        const duties = cells.get(key) ?? [];
        duties.push(slot);
        cells.set(key, duties);
        if (slot.kind !== "leave" && !replaced.has(slot.key)) {
          const staff = coverage.get(day) ?? new Set<string>();
          staff.add(slot.membership_id);
          coverage.set(day, staff);
        }
      }
    }
    return { cells, counts, coverage, slots };
  }, [definition.slots, definition.timezone, days, role, kind]);
  const slots = indexed.slots;
  const visiblePeople = people.filter(
    (p) =>
      p.display_name.toLowerCase().includes(search.trim().toLowerCase()) &&
      (!role || slots.some((s) => s.membership_id === p.id)),
  );
  const visibleIds = new Set(visiblePeople.map((person) => person.id));
  const visibleSlots = slots.filter((slot) =>
    visibleIds.has(slot.membership_id),
  );
  const conflicts = useMemo(
    () => conflictingDuties(definition.slots),
    [definition.slots],
  );
  const formatter = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const agenda = visibleSlots.sort(
    (a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at),
  );
  const title =
    mode === "month"
      ? formatter.format(new Date(`${days[0]}T12:00Z`))
      : `${new Date(`${days[0]}T12:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })} – ${new Date(`${days[6]}T12:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}`;
  const today = facilityDate(new Date(), definition.timezone);
  const time = (date: string) =>
    new Date(date).toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: definition.timezone,
    });
  return (
    <section
      className="rota-board"
      data-readonly={readOnly || undefined}
      aria-label="Staff schedule"
    >
      <div className="rota-board-toolbar">
        <div className="rota-period">
          <div className="rota-stepper">
            <button
              type="button"
              aria-label="Previous period"
              onClick={() => setAnchor(movePeriod(anchor, -1, mode))}
            >
              <Icon name="left" outline />
            </button>
            <button
              type="button"
              aria-label="Next period"
              onClick={() => setAnchor(movePeriod(anchor, 1, mode))}
            >
              <Icon name="right" outline />
            </button>
          </div>
          <h3 aria-live="polite">{title}</h3>
          <button
            type="button"
            className="rota-text-button"
            onClick={() => setAnchor(today)}
          >
            Today
          </button>
        </div>
        <div className="rota-toolbar-actions">
          <div className="rota-segment" aria-label="Schedule period">
            {(["month", "week"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
              >
                {m === "month" ? "Month" : "Week"}
              </button>
            ))}
          </div>
          <div className="rota-segment" aria-label="Schedule layout">
            <button
              type="button"
              aria-pressed={layout === "matrix"}
              onClick={() => setLayout("matrix")}
            >
              <Icon name="overview" size={16} outline /> Grid
            </button>
            <button
              type="button"
              aria-pressed={layout === "agenda"}
              onClick={() => setLayout("agenda")}
            >
              <Icon name="rounds" size={16} outline /> List
            </button>
          </div>
        </div>
      </div>
      <div className="rota-filters">
        <label className="rota-search">
          <Icon name="search" size={17} outline />
          <input
            aria-label="Search schedule staff"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find a staff member…"
          />
        </label>
        <select
          aria-label="Filter care team"
          value={role}
          onChange={(e) => setRole(e.target.value)}
        >
          <option value="">All care teams</option>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter duty type"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          <option value="">All duty types</option>
          {Object.entries(dutyKinds).map(([key, item]) => (
            <option key={key} value={key}>
              {item.label}
            </option>
          ))}
        </select>
        <span className="rota-filter-count">
          {visiblePeople.length} staff · {visibleSlots.length} duties
        </span>
      </div>
      {layout === "matrix" ? (
        <div
          className="rota-matrix-scroll"
          tabIndex={0}
          role="region"
          aria-label="Scrollable monthly staff rota"
        >
          <table className="rota-matrix">
            <caption className="sr-only">
              {title} staff schedule, {definition.timezone}.{" "}
              {readOnly
                ? "Published rota, read only."
                : "Select a duty to edit or an empty cell to add."}
            </caption>
            <thead>
              <tr>
                <th scope="col" className="rota-staff-column">
                  <span>STAFF MEMBER</span>
                  <small>Care team / profession</small>
                </th>
                {days.map((day) => {
                  const d = new Date(`${day}T12:00Z`);
                  const weekend = [0, 6].includes(d.getUTCDay());
                  return (
                    <th
                      key={day}
                      scope="col"
                      className={`${weekend ? "is-weekend" : ""} ${day === today ? "is-today" : ""}`}
                    >
                      <span>{d.getUTCDate()}</span>
                      <small>
                        {d.toLocaleDateString("en-GB", {
                          weekday: "short",
                          timeZone: "UTC",
                        })}
                      </small>
                    </th>
                  );
                })}
                <th scope="col" className="rota-total-column">
                  Duties
                </th>
              </tr>
            </thead>
            <tbody>
              {visiblePeople.map((person) => (
                <tr key={person.id}>
                  <th scope="row" className="rota-staff-column">
                    <div className="rota-person">
                      <span className="rota-avatar">
                        {person.display_name
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((s) => s[0])
                          .join("")}
                      </span>
                      <span>
                        <strong>{person.display_name}</strong>
                        <small>{person.role.replaceAll("_", " ")}</small>
                      </span>
                    </div>
                  </th>
                  {days.map((day) => {
                    const duties =
                      indexed.cells.get(person.id + ":" + day) ?? [];
                    const weekend = [0, 6].includes(
                      new Date(`${day}T12:00Z`).getUTCDay(),
                    );
                    return (
                      <td
                        key={day}
                        className={`${weekend ? "is-weekend" : ""} ${day === today ? "is-today" : ""}`}
                      >
                        <div className="rota-cell">
                          {duties.length ? (
                            duties.map((slot) => (
                              <button
                                type="button"
                                disabled={readOnly}
                                key={slot.key}
                                className={`rota-duty ${replaced.has(slot.key) ? "is-replaced" : ""} tone-${dutyKinds[slot.kind].tone} ${conflicts.has(slot.key) ? "has-conflict" : ""}`}
                                onClick={() => edit(slot)}
                                title={`${person.display_name} · ${slot.shift_code} · ${dutyKinds[slot.kind].label} · ${time(slot.starts_at)}–${time(slot.ends_at)}`}
                                aria-label={`${person.display_name}, ${day}, ${slot.shift_code}, ${dutyKinds[slot.kind].label}${replaced.has(slot.key) ? ", covered by substitute" : ""}${conflicts.has(slot.key) ? ", overlapping duty" : ""}`}
                              >
                                <span>{slot.shift_code}</span>
                                {slot.replaces_key && (
                                  <i aria-label="Substitute">↗</i>
                                )}
                              </button>
                            ))
                          ) : (
                            <button
                              type="button"
                              disabled={readOnly}
                              className="rota-empty-cell"
                              aria-label={`Add duty for ${person.display_name} on ${day}`}
                              onClick={() => add(person.id, day)}
                            >
                              +
                            </button>
                          )}
                        </div>
                      </td>
                    );
                  })}
                  <td className="rota-total-column">
                    {indexed.counts.get(person.id) ?? 0}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" className="rota-staff-column">
                  Scheduled staff <small>Matching staff on duty</small>
                </th>
                {days.map((day) => (
                  <td key={day}>
                    {Array.from(indexed.coverage.get(day) ?? []).filter((id) =>
                      visibleIds.has(id),
                    ).length || "—"}
                  </td>
                ))}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      ) : (
        <div
          className="rota-agenda"
          role="region"
          aria-label="Schedule list"
          tabIndex={0}
        >
          {agenda.map((s) => (
            <button
              type="button"
              key={s.key}
              disabled={readOnly}
              onClick={() => edit(s)}
              className="rota-agenda-item"
            >
              <span
                className={`rota-duty ${replaced.has(s.key) ? "is-replaced" : ""} tone-${dutyKinds[s.kind].tone}`}
              >
                {s.shift_code}
              </span>
              <span>
                <strong>
                  {people.find((p) => p.id === s.membership_id)?.display_name ??
                    "Staff member"}
                </strong>
                <small>
                  {new Date(s.starts_at).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    timeZone: definition.timezone,
                  })}{" "}
                  · {time(s.starts_at)} – {time(s.ends_at)} ·{" "}
                  {dutyKinds[s.kind].label}
                  {replaced.has(s.key) ? " · Covered by substitute" : ""}
                </small>
              </span>
              <Icon name="right" outline />
            </button>
          ))}
          {!agenda.length && (
            <div className="rota-empty">
              <Icon name="clock" size={32} />
              <h4>No duties in this period</h4>
              <p>Choose another period or add the first duty.</p>
              <button
                type="button"
                disabled={readOnly}
                onClick={() => add(undefined, days[0])}
              >
                Add a duty
              </button>
            </div>
          )}
        </div>
      )}
      {!visiblePeople.length && layout === "matrix" && (
        <div className="rota-empty">
          <h4>
            {loading
              ? "Loading staff…"
              : search || role
                ? "No matching staff"
                : "No active staff loaded"}
          </h4>
          <p>
            {loading
              ? "Your facility directory is loading."
              : search || role
                ? "Adjust the staff or team filter."
                : "Add active staff to your facility to begin scheduling."}
          </p>
        </div>
      )}
      <footer className="rota-legend">
        <span className="rota-legend-label">DUTY KEY</span>
        {Object.entries(dutyKinds).map(([key, item]) => (
          <span key={key}>
            <i className={`tone-${item.tone}`} />
            {item.label}
          </span>
        ))}
        <span className="rota-timezone">
          <Icon name="clock" size={14} outline /> {definition.timezone}
        </span>
      </footer>
      {definition.shift_codes.length > 0 && (
        <div className="rota-code-key">
          {definition.shift_codes.map((code) => (
            <span key={code.code}>
              <b>{code.code}</b>
              {code.label}
            </span>
          ))}
        </div>
      )}
      {conflicts.size > 0 && (
        <p className="rota-conflict-note" role="status">
          {conflicts.size} duties have overlapping assignments. Review them
          before publication.
        </p>
      )}
      <span className="sr-only">
        Period ends {addDays(days[days.length - 1], 1)} exclusive.
      </span>
    </section>
  );
}
