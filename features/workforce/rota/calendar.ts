import type { Definition } from "./contract";
export type Duty = Definition["slots"][number];
export type RotaPerson = { id: string; display_name: string; role: string };
export const dutyKinds = {
  covering: { label: "On duty", tone: "day" },
  on_call: { label: "On call", tone: "call" },
  backup: { label: "Backup", tone: "backup" },
  leave: { label: "Leave", tone: "leave" },
} as const;
export function facilityDate(value: string | Date, timezone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}
export function addDays(day: string, amount: number) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}
export function calendarDays(anchor: string, mode: "month" | "week") {
  const date = new Date(`${anchor}T12:00:00Z`);
  if (mode === "week") {
    const start = addDays(anchor, -((date.getUTCDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }
  const start = anchor.slice(0, 7) + "-01";
  const count = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate();
  return Array.from({ length: count }, (_, i) => addDays(start, i));
}
export function movePeriod(
  anchor: string,
  direction: number,
  mode: "month" | "week",
) {
  if (mode === "week") return addDays(anchor, direction * 7);
  const date = new Date(`${anchor.slice(0, 7)}-01T12:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + direction);
  return date.toISOString().slice(0, 10);
}
export function dutyOnDay(slot: Duty, day: string, timezone: string) {
  // End is exclusive: a duty ending at midnight must not spill into the next day.
  return (
    facilityDate(slot.starts_at, timezone) <= day &&
    facilityDate(new Date(new Date(slot.ends_at).getTime() - 1), timezone) >=
      day
  );
}
export function overlaps(a: Duty, b: Duty) {
  return (
    a.membership_id === b.membership_id &&
    new Date(a.starts_at) < new Date(b.ends_at) &&
    new Date(b.starts_at) < new Date(a.ends_at)
  );
}
export function conflictingDuties(slots: Duty[]) {
  const conflicts = new Set<string>();
  const grouped = new Map<string, Duty[]>();
  const replaced = new Set(
    slots.map((slot) => slot.replaces_key).filter(Boolean),
  );
  for (const slot of slots.filter(
    (slot) => !replaced.has(slot.key) && slot.kind !== "leave",
  ))
    grouped.set(slot.membership_id, [
      ...(grouped.get(slot.membership_id) ?? []),
      slot,
    ]);
  for (const group of grouped.values()) {
    group.sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
    for (let i = 0; i < group.length; i++)
      for (let j = i + 1; j < group.length; j++) {
        if (new Date(group[j].starts_at) >= new Date(group[i].ends_at)) break;
        if (
          overlaps(group[i], group[j]) &&
          group[i].replaces_key !== group[j].key &&
          group[j].replaces_key !== group[i].key
        ) {
          conflicts.add(group[i].key);
          conflicts.add(group[j].key);
        }
      }
  }
  return conflicts;
}
export function validateDuty(slot: Duty, definition: Definition) {
  if (!slot.membership_id) return "Choose a staff member.";
  if (!definition.shift_codes.some((code) => code.code === slot.shift_code))
    return "Choose a configured shift code.";
  if (
    !Number.isFinite(Date.parse(slot.starts_at)) ||
    !Number.isFinite(Date.parse(slot.ends_at)) ||
    Date.parse(slot.ends_at) <= Date.parse(slot.starts_at)
  )
    return "The end must be later than the start.";
  if (Date.parse(slot.ends_at) - Date.parse(slot.starts_at) > 31 * 86400000)
    return "A duty interval cannot exceed 31 days.";
  if (slot.kind !== "leave" && (!slot.role_id || !slot.department_id))
    return "Choose a care-team role for this duty.";
  if (slot.kind === "on_call" && !slot.specialty)
    return "Choose a specialty for on-call coverage.";
  if (slot.specialty) {
    const specialty = definition.specialties.find(
      (item) => item.code === slot.specialty,
    );
    if (!specialty) return "Choose a configured specialty.";
    if (!specialty.qualified_membership_ids.includes(slot.membership_id))
      return "This staff member is not qualified for the selected specialty.";
  }
  if (slot.replaces_key) {
    const original = definition.slots.find(
      (item) => item.key === slot.replaces_key,
    );
    if (
      !original ||
      original.key === slot.key ||
      original.replaces_key ||
      original.kind === "leave" ||
      original.membership_id === slot.membership_id ||
      slot.kind === "leave" ||
      definition.slots.some(
        (other) =>
          other.key !== slot.key && other.replaces_key === slot.replaces_key,
      ) ||
      original.role_id !== slot.role_id ||
      original.department_id !== slot.department_id ||
      original.specialty !== slot.specialty ||
      Date.parse(original.starts_at) !== Date.parse(slot.starts_at) ||
      Date.parse(original.ends_at) !== Date.parse(slot.ends_at)
    )
      return "A substitute must cover one complete matching duty for another staff member. Match its team, specialty and times.";
  }
  return null;
}
