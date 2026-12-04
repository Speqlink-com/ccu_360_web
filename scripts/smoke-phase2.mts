/** Synthetic UI acceptance only. Start the owned local preview on port 3117 first. */
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
const base = "http://127.0.0.1:3117";
const uid = "00000000-0000-4000-8000-000000000001",
  org = "00000000-0000-4000-8000-000000000002",
  member = "00000000-0000-4000-8000-000000000003",
  rid = "00000000-0000-4000-8000-000000000004",
  draftId = "00000000-0000-4000-8000-000000000005";
const user = {
  id: uid,
  email: "synthetic@example.org",
  display_name: "Synthetic Administrator",
  platform_role: "user",
  status: "active",
  email_verified: true,
  mfa_enabled: true,
  memberships: [
    {
      id: member,
      organization_id: org,
      provider_name: "Synthetic Facility",
      role: "provider_admin",
      status: "active",
      provider_status: "active",
    },
  ],
  session_id: "00000000-0000-4000-8000-000000000006",
  organization_id: org,
  mfa_verified: true,
};
let phone = {
  phone_number: null as string | null,
  verified_at: null as string | null,
  version: 0,
  sms_available: false,
  sms_unavailable_reason: "sms_not_configured" as string | null,
};
let draft = {
  id: draftId,
  name: "Synthetic rota",
  version: 1,
  definition: {
    timezone: "Africa/Nairobi",
    handover_lead_minutes: 30,
    shift_codes: [] as { code: string; label: string }[],
    specialties: [],
    slots: [],
  },
};
let saved = false,
  published = false;
const browser = await chromium.launch({ headless: true, channel: "chrome" });
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1050 },
  });
  await context.addCookies([
    {
      name: "ccu-access",
      value: "synthetic-ui-cookie",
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
    let data: unknown = { items: [] };
    let status = 200;
    if (path === "auth/me") data = user;
    else if (path === "auth/phone" && method === "GET") data = phone;
    else if (path === "auth/phone/challenges") {
      assert.equal(
        route.request().postDataJSON().phone_number,
        "+254712345678",
      );
      data = {
        challenge_id: uid,
        masked_number: "+254 •••• 678",
        expires_at: new Date(Date.now() + 300000).toISOString(),
        resend_after_seconds: 60,
        delivery_state: "pending",
      };
      status = 202;
    } else if (path === "auth/phone/verify") {
      assert.equal(route.request().postDataJSON().code, "123456");
      phone = {
        ...phone,
        phone_number: "+254712345678",
        verified_at: new Date().toISOString(),
        version: 1,
      };
      data = phone;
    } else if (path === "communication/realtime/tickets") {
      data = { error: "synthetic_realtime_disabled" };
      status = 503;
    } else if (path === "communication/events")
      data = { items: [], cursor: 0, resync_required: false };
    else if (path === "workforce/rota")
      data = {
        items: [
          {
            id: draftId,
            name: draft.name,
            version: draft.version,
            slots: draft.definition.slots.length,
            updated_at: new Date().toISOString(),
          },
        ],
        head_version: 0,
        active_revision_id: null,
        import_enabled: true,
        publishing_enabled: true,
      };
    else if (path === `workforce/rota/drafts/${draftId}` && method === "GET")
      data = draft;
    else if (path === `workforce/rota/drafts/${draftId}` && method === "PUT") {
      const body = route.request().postDataJSON();
      assert.equal(body.definition.shift_codes[0].code, "DAY");
      draft = {
        ...draft,
        name: body.name,
        definition: body.definition,
        version: draft.version + 1,
      };
      saved = true;
      data = draft;
    } else if (path === `workforce/rota/drafts/${draftId}/publish`) {
      published = true;
      data = { revision: 1 };
      status = 201;
    } else if (path === "workforce/roles")
      data = {
        items: [
          {
            id: rid,
            department_id: org,
            name: "Synthetic medical team",
            code: "MED",
            identity_roles: ["doctor"],
            capabilities: ["read", "write"],
            active: true,
            version: 1,
            membership_mode: "profession",
          },
        ],
      };
    else if (path === `identity/providers/${org}/members`)
      data = {
        items: [
          {
            id: member,
            user_id: uid,
            display_name: "Synthetic Doctor",
            email: "doctor@example.org",
            role: "doctor",
            status: "active",
            user_status: "active",
          },
        ],
      };
    else if (path === "messaging/policy")
      data = {
        enabled: false,
        dual_occasions: [],
        version: 0,
        global_enabled: false,
        sms_available: false,
        email_available: true,
      };
    return route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(data),
    });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(120000);
  page.setDefaultNavigationTimeout(120000);
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  await page.goto(base + "/dashboard/security");
  await page
    .getByRole("heading", { name: "Verified phone", exact: true })
    .waitFor();
  await page
    .getByText("SMS verification is awaiting messaging setup.", {
      exact: false,
    })
    .waitFor();
  assert.equal(
    await page
      .getByRole("button", { name: "Send verification code", exact: true })
      .count(),
    0,
  );
  phone = { ...phone, sms_available: true, sms_unavailable_reason: null };
  await page.reload();
  await page
    .getByRole("heading", { name: "Verified phone", exact: true })
    .waitFor();
  const panel = page
    .locator("section")
    .filter({
      has: page.getByRole("heading", { name: "Verified phone", exact: true }),
    })
    .last();
  await panel.getByLabel("Phone number", { exact: true }).fill("+254712345678");
  await panel
    .getByLabel("Current password", { exact: true })
    .fill("Synthetic-password-only");
  await panel
    .getByRole("button", { name: "Send verification code", exact: true })
    .click();
  await panel.getByLabel("Six-digit code", { exact: true }).fill("123456");
  await panel
    .getByRole("button", { name: "Verify phone", exact: true })
    .click();
  await panel.getByText("+254712345678", { exact: true }).waitFor();
  await page.screenshot({
    path: "/tmp/ccu360-phase2-phone.png",
    fullPage: true,
  });
  await page.goto(base + "/dashboard/operations?view=rota");
  await page
    .getByRole("heading", { name: "Rota & coverage", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "Edit rota", exact: true }).click();
  await page
    .getByRole("heading", { name: "Rota editor", exact: true })
    .waitFor();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Code", { exact: true }).fill("DAY");
  await dialog
    .getByLabel("Meaning", { exact: true })
    .fill("Approved daytime coverage");
  await dialog
    .getByRole("button", { name: "Add shift code", exact: true })
    .click();
  await dialog.getByLabel("Employee", { exact: true }).selectOption(member);
  await dialog
    .getByLabel("Care-team role (duties only)", { exact: false })
    .selectOption(rid);
  await dialog.getByLabel("Shift code", { exact: true }).selectOption("DAY");
  await dialog
    .getByLabel("Starts at (your timezone)", { exact: true })
    .fill("2026-12-02T08:00");
  await dialog
    .getByLabel("Ends at (your timezone)", { exact: true })
    .fill("2026-12-02T16:00");
  await dialog.getByRole("button", { name: "Add duty", exact: true }).click();
  await dialog
    .getByLabel("Change reason", { exact: true })
    .fill("Define approved daytime shift");
  await dialog.getByRole("button", { name: "Save draft", exact: true }).click();
  await dialog.getByLabel("Approval reason", { exact: true }).waitFor();
  assert.equal(saved, true);
  await dialog
    .getByLabel("Approval reason", { exact: true })
    .fill("Approve synthetic rota for local verification");
  await page.screenshot({
    path: "/tmp/ccu360-phase2-rota.png",
    fullPage: true,
  });
  await dialog
    .getByRole("button", { name: "Approve & publish rota", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Rota editor", exact: true })
    .waitFor({ state: "hidden" });
  assert.equal(published, true);
  assert.deepEqual(failures, []);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(450);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
    true,
  );
  await page.screenshot({
    path: "/tmp/ccu360-phase2-workforce-mobile.png",
    fullPage: true,
  });
  console.log(
    "PASS synthetic UI: optional SMS, phone request/verify, rota editing/save/publish and mobile layout; no external calls",
  );
  await context.close();
} finally {
  await browser.close();
}
