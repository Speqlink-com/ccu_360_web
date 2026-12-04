/** Loopback-only synthetic API for connected-browser verification. Never a production entrypoint. */
import { createServer } from "node:http";
if (
  process.env.NODE_ENV === "production" ||
  process.env.CCU360_VERIFICATION_MOCK !== "1"
)
  throw new Error("Explicit local verification mode required");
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
let row = null;
const history = [];
let prefs = {
  email_enabled: true,
  sms_enabled: false,
  version: 0,
  sms_eligible: true,
};
const identity = (receiving) => ({
  id: receiving ? incoming : userId,
  email: receiving ? "receiver@example.test" : "requester@example.test",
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
createServer(async (req, res) => {
  let raw = "";
  for await (const part of req) {
    raw += part;
    if (raw.length > 20000) {
      res.writeHead(413);
      return res.end();
    }
  }
  let body = {};
  try {
    body = raw ? JSON.parse(raw) : {};
  } catch {
    res.writeHead(400);
    return res.end();
  }
  const path = new URL(req.url, "http://127.0.0.1").pathname.replace(
    /^\/api\/v1\//,
    "",
  );
  const receiving = (req.headers.authorization ?? "").includes("receiver");
  let result = { items: [] },
    status = 200;
  if (path === "auth/login") {
    if (
      !["requester@example.test", "receiver@example.test"].includes(
        body.email,
      ) ||
      body.password !== "Synthetic!River2026"
    ) {
      status = 401;
      result = { title: "invalid_credentials" };
    } else {
      const who = body.email.startsWith("receiver") ? "receiver" : "requester";
      result = {
        access_token: `synthetic-${who}-access-token-for-browser-only`,
        refresh_token: `synthetic-${who}-refresh-token-at-least-thirty-two`,
        expires_in: 900,
      };
    }
  } else if (path === "auth/me") result = identity(receiving);
  else if (path === "auth/logout" || path === "auth/logout-all")
    result = { message: "Synthetic session ended" };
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
    if (req.method === "PUT")
      prefs = {
        ...prefs,
        email_enabled: body.email_enabled,
        sms_enabled: body.sms_enabled,
        version: prefs.version + 1,
      };
    result = prefs;
  } else if (path === "communication/realtime/tickets") {
    status = 503;
    result = { title: "synthetic_realtime_disabled" };
  } else if (path === "communication/events")
    result = { items: [], cursor: 0, resync_required: false, has_more: false };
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
  else if (path === "connect360/consultations" && req.method === "POST") {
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
    const states = {
      submit: "requested",
      acknowledge: "acknowledged",
      accept: "accepted",
      start_review: "reviewing",
      recommend: "recommended",
      complete: "completed",
      cancel: "cancelled",
    };
    row = {
      ...row,
      status: states[body.action],
      version: row.version + 1,
      assigned_to: incoming,
      eta: body.eta ?? row.eta,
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
          display_name: identity(receiving).display_name,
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
  res.writeHead(status, {
    "content-type": "application/json",
    "cache-control": "no-store",
  });
  res.end(JSON.stringify(result));
}).listen(8183, "127.0.0.1", () =>
  console.log(
    "Synthetic verification API on loopback 8183. No external requests are made.",
  ),
);
