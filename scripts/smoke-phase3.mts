/** Synthetic browser contracts only. Own local preview: port 3118; all external requests blocked. */
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
const base = "http://127.0.0.1:3118";
const ids = Array.from(
  { length: 9 },
  (_, i) => `00000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
);
const [
  org,
  requester,
  incoming,
  caseId,
  roleId,
  targetId,
  consultId,
  userId,
  sessionId,
] = ids;
let receiving = false;
let row: Record<string, unknown> | null = null;
const history: Record<string, unknown>[] = [];
let preference = {
  email_enabled: true,
  sms_enabled: false,
  version: 0,
  sms_eligible: true,
};
const identity = () => ({
  id: receiving ? incoming : userId,
  email: "synthetic@example.org",
  display_name: receiving
    ? "Synthetic Receiving Doctor"
    : "Synthetic Requesting Doctor",
  platform_role: "user",
  status: "active",
  email_verified: true,
  mfa_enabled: true,
  mfa_verified: true,
  organization_id: org,
  session_id: sessionId,
  memberships: [
    {
      id: receiving ? incoming : requester,
      organization_id: org,
      provider_name: "Synthetic Facility",
      role: "doctor",
      status: "active",
      provider_status: "active",
    },
  ],
});
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1050 },
  });
  await context.addCookies([
    {
      name: "ccu-access",
      value: "synthetic-browser-fixture",
      url: base,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  await context.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== base) return route.abort();
    if (!url.pathname.startsWith("/api/v1/")) return route.continue();
    const path = url.pathname.slice(8),
      method = route.request().method();
    let result: unknown = { items: [] },
      status = 200;
    if (path === "auth/me") result = identity();
    else if (path === "worksite/status")
      result = { exempt: false, required: false, allowed: true };
    else if (path === "auth/phone")
      result = {
        phone_number: "+254712345678",
        verified_at: new Date().toISOString(),
        version: 1,
        sms_available: false,
        sms_unavailable_reason: "sms_not_configured",
      };
    else if (path === "auth/notification-preferences") {
      if (method === "PUT") {
        const body = route.request().postDataJSON();
        assert.equal(body.acknowledge_sms, true);
        preference = {
          ...preference,
          email_enabled: body.email_enabled,
          sms_enabled: body.sms_enabled,
          version: preference.version + 1,
        };
      }
      result = preference;
    } else if (path === "communication/realtime/tickets") {
      status = 503;
      result = { error: "synthetic_socket_disabled" };
    } else if (path === "communication/events")
      result = {
        items: [],
        cursor: 0,
        resync_required: false,
        has_more: false,
      };
    else if (path === "connect360/capabilities")
      result = { enabled: true, can_order: true, agent_execution: false };
    else if (path === `connect360/directory/${caseId}`)
      result = {
        items: [
          {
            id: targetId,
            name: "Receiving clinical service",
            department_id: org,
          },
        ],
        my_roles: [{ id: roleId, name: "Requesting clinical team" }],
      };
    else if (path === "connect360/consultations" && method === "POST") {
      const body = route.request().postDataJSON();
      assert.equal(body.encounter_id, caseId);
      assert.equal(body.requesting_role_id, roleId);
      row = {
        id: consultId,
        encounter_id: caseId,
        requested_by: requester,
        requesting_role_id: roleId,
        target_role_id: targetId,
        assigned_to: null,
        specialty: "",
        question: body.question,
        status: "draft",
        version: 1,
        eta: null,
        updated_at: new Date().toISOString(),
        patient_name: "Synthetic Patient",
      };
      history.push({
        id: crypto.randomUUID(),
        version: 1,
        action: "drafted",
        actor_id: requester,
        recorded_at: new Date().toISOString(),
        content: {
          status: "draft",
          question: body.question,
          actor_snapshot: {
            display_name: "Synthetic Requesting Doctor",
            profession: "doctor",
          },
        },
      });
      result = row;
      status = 201;
    } else if (path === "connect360/consultations")
      result = { items: row ? [row] : [] };
    else if (path === `connect360/consultations/${consultId}/transitions`) {
      const body = route.request().postDataJSON();
      assert.equal(body.expected_version, row!.version);
      const states: Record<string, string> = {
        submit: "requested",
        acknowledge: "acknowledged",
        accept: "accepted",
        start_review: "reviewing",
        recommend: "recommended",
        complete: "completed",
      };
      if (body.action === "complete")
        assert.equal(body.no_action_required, true);
      row = {
        ...row!,
        status: states[body.action],
        version: Number(row!.version) + 1,
        assigned_to: incoming,
        eta: body.eta ?? row!.eta,
        updated_at: new Date().toISOString(),
      };
      history.push({
        id: crypto.randomUUID(),
        version: row.version,
        action: body.action,
        actor_id: receiving ? incoming : requester,
        recorded_at: new Date().toISOString(),
        content: {
          status: row.status,
          note: body.note,
          actor_snapshot: {
            display_name: identity().display_name,
            profession: "doctor",
          },
        },
      });
      result = row;
    } else if (path === `connect360/consultations/${consultId}`)
      result = {
        consultation: row,
        history,
        history_has_more: false,
        history_offset: 0,
        actions: [],
        coverage: {
          state: "covered",
          reason: null,
          candidates: [
            {
              membership_id: incoming,
              display_name: "Synthetic Receiving Doctor",
              ends_at: new Date(Date.now() + 7200000).toISOString(),
            },
          ],
        },
        encounter_version: 8,
        permissions: {
          requester: !receiving,
          receiving,
          manage: true,
          create_actions: true,
        },
      };
    return route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(result),
    });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(90_000);
  page.setDefaultNavigationTimeout(90_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(base + `/dashboard/connect?encounter=${caseId}`);
  await page
    .getByRole("button", { name: "Consultations", exact: true })
    .click();
  await page
    .getByRole("button", { name: "New consultation", exact: true })
    .click();
  let drawer = page.getByRole("dialog");
  await drawer
    .getByLabel("Your clinical team", { exact: true })
    .selectOption(roleId);
  await drawer
    .getByLabel("Receiving service", { exact: true })
    .selectOption(targetId);
  await drawer
    .getByLabel("Clinical question", { exact: true })
    .fill("Synthetic question for a human-led multidisciplinary review.");
  await drawer
    .getByRole("button", { name: "Save consultation draft", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Consultation", exact: true })
    .waitFor();
  drawer = page.getByRole("dialog");
  const act = async (action: string, note?: string) => {
    const previous = Number(row!.version);
    await drawer
      .getByLabel("Next action", { exact: true })
      .selectOption(action);
    if (note)
      await drawer
        .getByLabel(
          action === "recommend"
            ? "Professional recommendation"
            : "Reason or update",
          { exact: true },
        )
        .fill(note);
    if (action === "accept") {
      const eta = new Date(Date.now() + 60 * 60 * 1000);
      const localEta = new Date(
        eta.getTime() - eta.getTimezoneOffset() * 60_000,
      )
        .toISOString()
        .slice(0, 16);
      await drawer
        .getByLabel("Review ETA (your timezone)", { exact: true })
        .fill(localEta);
    }
    if (action === "complete")
      await drawer
        .getByLabel("No further action is required", { exact: false })
        .check();
    await drawer
      .getByRole("button", { name: "Record consultation step", exact: true })
      .click();
    await drawer
      .getByText(`Revision ${previous + 1}`, { exact: true })
      .waitFor();
  };
  await act("submit");
  receiving = true;
  await page.reload();
  await page
    .getByRole("button", { name: "Consultations", exact: true })
    .click();
  await page.getByRole("button", { name: "Open request", exact: true }).click();
  drawer = page.getByRole("dialog");
  await act("acknowledge");
  await act("accept");
  await act("start_review");
  await act(
    "recommend",
    "Synthetic professional recommendation; no model-generated clinical advice.",
  );
  await page.screenshot({ path: "/tmp/ccu360-phase3-consultation.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(450);
  await page.screenshot({ path: "/tmp/ccu360-phase3-consultation-mobile.png" });
  await act(
    "complete",
    "Human review complete; no further clinical action is required.",
  );
  await page.goto(base + "/dashboard/security");
  const prefs = page
    .locator("section")
    .filter({
      has: page.getByRole("heading", {
        name: "Work notifications",
        exact: true,
      }),
    })
    .last();
  await prefs
    .getByLabel("I agree to receive operational SMS for this facility", {
      exact: true,
    })
    .check();
  await prefs
    .getByRole("button", { name: "Save notification choices", exact: true })
    .click();
  await prefs.getByText("Saved successfully.", { exact: true }).waitFor();
  assert.equal(preference.sms_enabled, true);
  assert.equal(row!.status, "completed");
  assert.deepEqual(errors, []);
  console.log(
    "PASS synthetic UI: consultation draft, submit, receiving acknowledgement, ETA, review, recommendation, no-action completion, mobile drawer and verified-phone SMS consent; external requests blocked",
  );
  await context.close();
} finally {
  await browser.close();
}
