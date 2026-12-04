import assert from "node:assert/strict";
import { test } from "node:test";
import { inZone } from "../features/workforce/rota/time";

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
