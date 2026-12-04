import assert from "node:assert/strict";
import { test } from "node:test";
import {
  inZone,
  facilityInput,
  fromFacilityInput,
} from "../features/workforce/rota/time";

test("rota instants preserve facility offsets across timezones and DST", () => {
  assert.equal(
    inZone("2026-12-01T06:00:00Z", "Africa/Nairobi"),
    "2026-12-01T09:00:00+03:00",
  );
  assert.equal(
    inZone("2026-07-01T06:00:00Z", "Europe/London"),
    "2026-07-01T07:00:00+01:00",
  );
  assert.equal(
    inZone("2026-12-01T06:00:00Z", "Europe/London"),
    "2026-12-01T06:00:00+00:00",
  );
  assert.throws(() => inZone("2026-12-01T06:00:00Z", "Invalid/Timezone"));
});

test("facility wall-clock editing is independent of the administrator device timezone", () => {
  assert.equal(
    facilityInput("2026-12-01T06:00:00Z", "Africa/Nairobi"),
    "2026-12-01T09:00",
  );
  assert.equal(
    fromFacilityInput("2026-12-01T09:00", "Africa/Nairobi"),
    "2026-12-01T09:00:00+03:00",
  );
  assert.equal(
    fromFacilityInput("2026-07-01T09:00", "Europe/London"),
    "2026-07-01T09:00:00+01:00",
  );
  assert.equal(
    fromFacilityInput("2026-12-01T09:00", "Asia/Kathmandu"),
    "2026-12-01T09:00:00+05:45",
  );
  assert.throws(
    () => fromFacilityInput("2026-02-30T09:00", "Africa/Nairobi"),
    /valid/,
  );
});
test("facility editing rejects missing and ambiguous DST times and preserves an existing repeated-hour offset", () => {
  assert.throws(
    () => fromFacilityInput("2026-03-29T01:30", "Europe/London"),
    /does not exist/,
  );
  assert.throws(
    () => fromFacilityInput("2026-10-25T01:30", "Europe/London"),
    /occurs twice/,
  );
  assert.equal(
    fromFacilityInput(
      "2026-10-25T01:30",
      "Europe/London",
      "2026-10-25T01:30:00+01:00",
    ),
    "2026-10-25T01:30:00+01:00",
  );
  assert.equal(
    fromFacilityInput(
      "2026-10-25T01:30",
      "Europe/London",
      "2026-10-25T01:30:00+00:00",
    ),
    "2026-10-25T01:30:00+00:00",
  );
});
