import { test } from "node:test";
import assert from "node:assert/strict";
import {
  calendarDays,
  conflictingDuties,
  dutyOnDay,
  movePeriod,
  validateDuty,
  type Duty,
} from "../features/workforce/rota/calendar";
import { empty } from "../features/workforce/rota/contract";
const slot: Duty = {
  key: "duty-1",
  membership_id: "staff-1",
  role_id: "role-1",
  department_id: "dept-1",
  specialty: "",
  kind: "covering",
  shift_code: "N",
  starts_at: "2026-11-30T20:00:00+03:00",
  ends_at: "2026-12-01T00:00:00+03:00",
  replaces_key: null,
};
test("rota calendar handles leap months, Monday-based weeks and year boundaries", () => {
  assert.equal(calendarDays("2028-02-15", "month").length, 29);
  assert.deepEqual(calendarDays("2027-01-03", "week"), [
    "2026-12-28",
    "2026-12-29",
    "2026-12-30",
    "2026-12-31",
    "2027-01-01",
    "2027-01-02",
    "2027-01-03",
  ]);
  assert.equal(movePeriod("2026-12-31", 1, "month"), "2027-01-01");
  assert.equal(movePeriod("2026-12-31", 1, "week"), "2027-01-07");
});
test("overnight duty cells use facility dates and exclude the midnight end", () => {
  assert.equal(dutyOnDay(slot, "2026-11-30", "Africa/Nairobi"), true);
  assert.equal(dutyOnDay(slot, "2026-12-01", "Africa/Nairobi"), false);
  assert.equal(
    dutyOnDay(
      { ...slot, ends_at: "2026-12-01T08:00:00+03:00" },
      "2026-12-01",
      "Africa/Nairobi",
    ),
    true,
  );
});
test("overlap detection uses actual instants, preserves adjacent shifts and separates staff", () => {
  const overlap = {
    ...slot,
    key: "duty-2",
    starts_at: "2026-11-30T16:00:00Z",
    ends_at: "2026-11-30T18:00:00Z",
  };
  assert.equal(conflictingDuties([slot, overlap]).size, 2);
  assert.equal(
    conflictingDuties([
      slot,
      {
        ...overlap,
        starts_at: slot.ends_at,
        ends_at: "2026-12-01T08:00:00+03:00",
      },
    ]).size,
    0,
  );
  assert.equal(
    conflictingDuties([slot, { ...overlap, membership_id: "other" }]).size,
    0,
  );
});
test("duty editor rejects invalid ranges, missing roles and missing shift codes", () => {
  const definition = { ...empty, shift_codes: [{ code: "N", label: "Night" }] };
  assert.equal(validateDuty(slot, definition), null);
  assert.match(
    validateDuty({ ...slot, ends_at: slot.starts_at }, definition)!,
    /end/,
  );
  assert.match(
    validateDuty({ ...slot, role_id: null }, definition)!,
    /care-team/,
  );
  assert.match(validateDuty(slot, empty)!, /shift code/);
  assert.equal(
    validateDuty({ ...slot, kind: "leave", role_id: null }, definition),
    null,
  );
  assert.match(
    validateDuty({ ...slot, kind: "on_call" }, definition)!,
    /specialty/,
  );
});

test("substitution requires matching scope and interval and cannot replace the same duty twice", () => {
  const original = { ...slot, key: "original" };
  const substitute = {
    ...slot,
    key: "substitute",
    membership_id: "staff-2",
    kind: "backup" as const,
    replaces_key: "original",
  };
  const definition = {
    ...empty,
    shift_codes: [{ code: "N", label: "Night" }],
    slots: [original, substitute],
  };
  assert.equal(validateDuty(substitute, definition), null);
  assert.match(
    validateDuty(
      { ...substitute, ends_at: "2026-12-01T01:00:00+03:00" },
      definition,
    )!,
    /complete matching duty/,
  );
  assert.match(
    validateDuty(substitute, {
      ...definition,
      slots: [...definition.slots, { ...substitute, key: "duplicate" }],
    })!,
    /complete matching duty/,
  );
  const newDuty = { ...original, key: "other" };
  assert.equal(conflictingDuties([original, substitute, newDuty]).size, 0);
  assert.equal(
    conflictingDuties([original, { ...original, key: "leave", kind: "leave" }])
      .size,
    0,
  );
});
test("specialty validation requires configured qualifications and bounded intervals", () => {
  const definition = {
    ...empty,
    shift_codes: [{ code: "N", label: "Night" }],
    specialties: [
      { code: "GEN", label: "Medicine", qualified_membership_ids: ["staff-1"] },
    ],
  };
  assert.equal(
    validateDuty({ ...slot, kind: "on_call", specialty: "GEN" }, definition),
    null,
  );
  assert.match(
    validateDuty(
      { ...slot, kind: "on_call", specialty: "GEN", membership_id: "other" },
      definition,
    )!,
    /not qualified/,
  );
  assert.match(
    validateDuty(
      { ...slot, ends_at: "2027-02-01T00:00:00+03:00" },
      definition,
    )!,
    /31 days/,
  );
});
