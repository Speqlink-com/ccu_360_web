import assert from "node:assert/strict";
import { test } from "node:test";
import { observedServerTime } from "../features/worksite/location";
import { allowedGatewayPath } from "../lib/server/identity-gateway";
import {
  latestMeasurements,
  factText,
  type PatientBriefing,
} from "../features/agent/staff-contract";

test("fresh location uses server time despite device clock skew; old readings are still rejected", () => {
  const serverTime = "2026-12-19T10:00:00.000Z";
  for (const skew of [-86_400_000, 86_400_000]) {
    const localNow = Date.parse(serverTime) + skew + 2000;
    assert.equal(
      observedServerTime({
        serverTime,
        receivedAt: 100,
        sampledAt: 2100,
        sampleTimestamp: localNow - 250,
        localNow,
      }),
      "2026-12-19T10:00:01.750Z",
    );
    assert.throws(
      () =>
        observedServerTime({
          serverTime,
          receivedAt: 100,
          sampledAt: 2100,
          sampleTimestamp: localNow - 31_000,
          localNow,
        }),
      /fresh/,
    );
    assert.throws(
      () =>
        observedServerTime({
          serverTime,
          receivedAt: 100,
          sampledAt: 2100,
          sampleTimestamp: localNow + 6000,
          localNow,
        }),
      /fresh/,
    );
  }
  assert.throws(
    () =>
      observedServerTime({
        serverTime,
        receivedAt: 0,
        sampledAt: 60_000,
        sampleTimestamp: 1,
        localNow: 1,
      }),
    /fresh/,
  );
});
test("staff assistant gateway grants only scoped reads and question retrieval, never new write authority", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  for (const path of [
    "agent/briefings",
    "agent/updates",
    "agent/assistant/capabilities",
    `agent/briefings/${id}`,
  ]) {
    assert.equal(allowedGatewayPath(path, "GET"), true);
    assert.equal(allowedGatewayPath(path, "PUT"), false);
    assert.equal(allowedGatewayPath(path, "DELETE"), false);
  }
  assert.equal(allowedGatewayPath("agent/assistant/questions", "POST"), true);
  assert.equal(allowedGatewayPath("agent/assistant/questions", "GET"), false);
  assert.equal(allowedGatewayPath("agent/service/delegations", "POST"), false);
  assert.equal(
    allowedGatewayPath(`agent/briefings/${id}/attest`, "POST"),
    false,
  );
});
test("current measurement chooses observed time, preserving source and verification instead of inventing a trend", () => {
  const row = {
    id: "source-1",
    label: "Blood pressure",
    hash: "hash",
    author: { display_name: "Synthetic Nurse" },
    unit: "mmHg",
    value: { status: "present", value: "120/80" },
    verification: ["disputed"],
    verification_conflict: false,
    observed_at: "2026-12-18T09:00:00Z",
    recorded_at: "2026-12-18T10:00:00Z",
  };
  const newer = {
    ...row,
    id: "source-2",
    observed_at: "2026-12-18T09:30:00Z",
    recorded_at: "2026-12-18T09:31:00Z",
    value: { status: "present", value: "125/82" },
  };
  const result = latestMeasurements([
    row,
    newer,
  ] as PatientBriefing["observations"]);
  assert.deepEqual(
    result.map((v) => v.id),
    ["source-2"],
  );
  assert.deepEqual(result[0].verification, ["disputed"]);
  assert.equal(factText({ status: "present", value: 0 }), "0");
  assert.equal(factText({ status: "present", value: false }), "No");
  assert.equal(
    factText({ status: "unknown", reason: "Not obtainable" }),
    "unknown · Not obtainable",
  );
});

test("location sampling waits past stale or imprecise first fixes and clears the watcher", async () => {
  const { freshPosition } = await import("../features/worksite/location");
  let notify!: PositionCallback;
  const cleared: number[] = [];
  const provider = {
    watchPosition: (callback: PositionCallback) => {
      notify = callback;
      return 7;
    },
    clearWatch: (id: number) => {
      cleared.push(id);
    },
  };
  const pending = freshPosition(provider, {
    maximumAccuracy: 100,
    timeoutMs: 500,
  });
  const fix = (age: number, accuracy: number) =>
    ({
      timestamp: Date.now() - age,
      coords: { latitude: -1, longitude: 36, accuracy },
    }) as GeolocationPosition;
  notify(fix(40_000, 20));
  notify(fix(10_000, 20));
  notify(fix(0, 200));
  assert.deepEqual(cleared, []);
  notify(fix(0, 20));
  const result = await pending;
  assert.equal(result.coords.accuracy, 20);
  assert.deepEqual(cleared, [7]);
  const controller = new AbortController();
  const cancelled = freshPosition(provider, { signal: controller.signal });
  controller.abort();
  await assert.rejects(cancelled, { name: "AbortError" });
  assert.deepEqual(cleared, [7, 7]);
});

test("assistant responses retain actionable task data and discard unsupported structured payloads", async () => {
  const { assistantAnswer, questionRecords } =
    await import("../features/agent/staff-contract");
  const task = {
    id: "synthetic-task",
    title: "Review new results",
    status: "open",
    due_at: null,
    role_id: "doctor",
  };
  const answer = assistantAnswer.parse({
    answer: "Outstanding team actions.",
    intent: "my_work",
    data: [task],
  });
  assert.deepEqual(questionRecords(answer.data).work, [task]);
  assert.deepEqual(questionRecords(answer.data).observations, []);
  const unsupported = assistantAnswer.parse({
    answer: "Choose a supported question.",
    data: "Unvalidated source payload",
  });
  assert.equal(unsupported.data, undefined);
});

test("facility sampling waits for a fitting uncertainty circle and checks every site", async () => {
  const { freshPosition, fitsFacility } =
    await import("../features/worksite/location");
  let notify!: PositionCallback;
  const cleared: number[] = [];
  const provider = {
    watchPosition: (callback: PositionCallback) => {
      notify = callback;
      return 8;
    },
    clearWatch: (id: number) => {
      cleared.push(id);
    },
  };
  const sites = [
    { latitude: 0, longitude: 0, radius_meters: 25 },
    { latitude: 0.000377, longitude: 0, radius_meters: 75 },
  ];
  const fix = (accuracy: number) =>
    ({
      timestamp: Date.now(),
      coords: {
        latitude: sites[0].latitude,
        longitude: sites[0].longitude,
        accuracy,
      },
    }) as GeolocationPosition;
  const pending = freshPosition(provider, {
    maximumAccuracy: 200,
    sites,
    timeoutMs: 500,
  });
  notify(fix(80)); // Under the policy ceiling, but outside both boundaries.
  assert.deepEqual(cleared, []);
  assert.equal(fitsFacility(fix(30), [sites[0]]), false);
  assert.equal(fitsFacility(fix(30), sites), true); // The overlapping site fits even when the smaller site does not.
  notify(fix(30));
  assert.equal((await pending).coords.accuracy, 30);
  assert.deepEqual(cleared, [8]);
  assert.equal(fitsFacility(fix(Number.NaN), sites), false);
  const timeout = freshPosition(provider, { sites, timeoutMs: 5 });
  notify(fix(100));
  await assert.rejects(timeout, /uncertainty circle crosses/);
  assert.deepEqual(cleared, [8, 8]);
});

test("location failures distinguish allowed permissions from geometry and accuracy failures", async () => {
  const { locationFailure, freshPosition } =
    await import("../features/worksite/location");
  const sites = [
    { name: "Test site", latitude: 0, longitude: 0, radius_meters: 25 },
  ];
  const fix = (accuracy: number) =>
    ({
      timestamp: Date.now(),
      coords: {
        latitude: 0,
        longitude: 0,
        accuracy,
      },
    }) as GeolocationPosition;
  const inside = locationFailure(fix(60), sites, 200);
  assert.match(inside.message, /position is inside/);
  assert.match(inside.diagnostics, /±60 m/);
  assert.match(inside.diagnostics, /0 m from centre, 25 m allowed radius/);
  assert.match(inside.diagnostics, /at least 60 m/);
  assert.match(locationFailure(fix(300), sites, 200).message, /accuracy limit/);
  assert.match(locationFailure(undefined, sites, 200).message, /No fresh/);
  let notify!: PositionCallback;
  let fail!: PositionErrorCallback;
  let cleared = 0;
  const provider = {
    watchPosition: (
      success: PositionCallback,
      error?: PositionErrorCallback | null,
    ) => {
      notify = success;
      fail = error!;
      return 9;
    },
    clearWatch: () => {
      cleared++;
    },
  };
  const pending = freshPosition(provider, { sites, maximumAccuracy: 200 });
  notify(fix(60));
  fail({ code: 3 } as GeolocationPositionError);
  await assert.rejects(
    pending,
    (error: Error) => error.message === inside.message,
  );
  assert.equal(cleared, 1);
  const invalid = freshPosition(provider, { timeoutMs: 5 });
  notify({ ...fix(1), coords: { ...fix(1).coords, latitude: Number.NaN } });
  await assert.rejects(invalid, /No fresh/);
});

test("a reading captured during the current check stays eligible within server freshness bounds", async () => {
  const { freshPosition } = await import("../features/worksite/location");
  const originalNow = Date.now;
  let clock = 100_000;
  let notify!: PositionCallback;
  const provider = {
    watchPosition: (success: PositionCallback) => {
      notify = success;
      return 10;
    },
    clearWatch: () => {},
  };
  Date.now = () => clock;
  try {
    const pending = freshPosition(provider, { timeoutMs: 500 });
    clock += 20_000;
    notify({
      timestamp: 110_000,
      coords: { latitude: 0, longitude: 0, accuracy: 10 },
    } as GeolocationPosition);
    assert.equal((await pending).timestamp, 110_000);
  } finally {
    Date.now = originalNow;
  }
});
