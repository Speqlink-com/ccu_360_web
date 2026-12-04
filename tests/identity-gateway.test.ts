import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import {
  identityGateway,
  mutationOriginAllowed,
  upstreamOrigin,
  allowedGatewayPath,
  validGatewayQuery,
} from "../lib/server/identity-gateway";
import { authCookieNames } from "../lib/server/auth-cookies";
import { collectEntryValues } from "../features/live/entry-values";
import { createIdentityUI } from "../store/identity-ui";
import type { Section } from "../features/live/journey-contract";
const cookie = authCookieNames();
const base = "https://ccu360.health/api/v1/";
function request(
  path: string,
  method = "POST",
  data: unknown = {},
  cookies = "",
) {
  return new NextRequest(base + path, {
    method,
    headers: {
      origin: "https://ccu360.health",
      "Content-Type": "application/json",
      cookie: cookies,
    },
    ...(method !== "GET" ? { body: JSON.stringify(data) } : {}),
  });
}
const tokens = {
  access_token: "synthetic-access-token-with-sufficient-length",
  refresh_token: "synthetic-refresh-token-with-at-least-32-characters",
  expires_in: 600,
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
test("gateway stores tokens only in HttpOnly cookies and never returns them to browser code", async () => {
  const response = await identityGateway(
    request("auth/login"),
    "auth/login",
    async () => json(tokens),
  );
  assert.deepEqual(await response.json(), { step: "authenticated" });
  assert.equal(response.cookies.get(cookie.access)?.value, tokens.access_token);
  assert.match(response.headers.get("set-cookie")!, /HttpOnly/i);
  assert.match(response.headers.get("set-cookie")!, /SameSite=lax/i);
  assert.match(response.headers.get("cache-control")!, /no-store/);
});
test("MFA challenge is kept in an HttpOnly cookie and injected by the server", async () => {
  const challenge = "synthetic-challenge-token-that-is-long-enough";
  const login = await identityGateway(
    request("auth/login"),
    "auth/login",
    async () => json({ mfa_required: true, challenge_token: challenge }),
  );
  assert.deepEqual(await login.json(), { step: "verify" });
  assert.equal(login.cookies.get(cookie.challenge)?.value, challenge);
  let body: unknown;
  await identityGateway(
    request(
      "auth/mfa/verify",
      "POST",
      { code: "123456", challenge_token: "forged" },
      `${cookie.challenge}=${challenge}`,
    ),
    "auth/mfa/verify",
    async (_url, init) => {
      body = JSON.parse(String(init?.body));
      return json(tokens);
    },
  );
  assert.deepEqual(body, { code: "123456", challenge_token: challenge });
});
test("restricted enrollment token is used only for MFA enrollment; recovery codes are returned once", async () => {
  const enrollment = "synthetic-enrollment-token-with-sufficient-length";
  const login = await identityGateway(
    request("auth/login"),
    "auth/login",
    async () =>
      json({ mfa_enrollment_required: true, enrollment_token: enrollment }),
  );
  assert.deepEqual(await login.json(), { step: "enroll" });
  let authorization = "";
  const response = await identityGateway(
    request(
      "auth/mfa/totp/confirm",
      "POST",
      { code: "123456" },
      `${cookie.enrollment}=${enrollment}`,
    ),
    "auth/mfa/totp/confirm",
    async (_url, init) => {
      authorization = (init?.headers as Record<string, string>).Authorization;
      return json({ ...tokens, recovery_codes: ["single-use-synthetic-code"] });
    },
  );
  assert.equal(authorization, "Bearer " + enrollment);
  assert.deepEqual(await response.json(), {
    step: "authenticated",
    recovery_codes: ["single-use-synthetic-code"],
  });
  const denied = await identityGateway(
    request("identity/users", "GET", {}, `${cookie.enrollment}=${enrollment}`),
    "identity/users",
    async () => {
      throw new Error("must not run");
    },
  );
  assert.equal(denied.status, 401);
});
test("cross-origin mutations, missing origins and unapproved paths fail before network access", async () => {
  for (const origin of ["https://evil.example", "null", ""]) {
    const req = new NextRequest(base + "auth/login", {
      method: "POST",
      headers: { origin },
      body: "{}",
    });
    assert.equal(mutationOriginAllowed(req), false);
    assert.equal(
      (
        await identityGateway(req, "auth/login", async () => {
          throw new Error("must not run");
        })
      ).status,
      403,
    );
  }
  for (const path of [
    "../auth/me",
    "auth/me/other",
    "journey/%2e%2e",
    "https://evil.example",
  ])
    assert.equal(allowedGatewayPath(path, "GET"), false);
  assert.throws(() => upstreamOrigin("https://evil.example"));
  assert.throws(() => upstreamOrigin("https://api.ccu360.health@evil.example"));
  assert.throws(() => upstreamOrigin("http://127.0.0.1:8000", true));
  assert.equal(
    upstreamOrigin("http://127.0.0.1:8016", false),
    "http://127.0.0.1:8016",
  );
});
test("refresh ignores browser-supplied credentials, rotates cookies, and clears revoked sessions", async () => {
  let sent: unknown;
  const refresh = "synthetic-cookie-refresh-token-1234567890";
  const response = await identityGateway(
    request(
      "auth/refresh",
      "POST",
      { refresh_token: "forged" },
      `${cookie.refresh}=${refresh}`,
    ),
    "auth/refresh",
    async (_url, init) => {
      sent = JSON.parse(String(init?.body));
      return json(tokens);
    },
  );
  assert.deepEqual(sent, { refresh_token: refresh });
  assert.equal(response.status, 200);
  const revoked = await identityGateway(
    request("auth/refresh", "POST", {}, `${cookie.refresh}=${refresh}`),
    "auth/refresh",
    async () => json({ detail: "invalid_refresh_token" }, 401),
  );
  assert.equal(revoked.cookies.get(cookie.refresh)?.value, "");
});
test("bearer headers are derived exclusively from server cookies, and validation inputs never leak", async () => {
  let sent: unknown;
  const req = request("auth/me", "GET", {}, `${cookie.access}=trusted-cookie`);
  req.headers.set("Authorization", "Bearer attacker-value");
  const response = await identityGateway(req, "auth/me", async (_url, init) => {
    sent = (init?.headers as Record<string, string>).Authorization;
    return json(
      {
        detail: [
          {
            input: "sensitive-credential",
            msg: "untrusted validation message",
          },
        ],
      },
      422,
    );
  });
  assert.equal(sent, "Bearer trusted-cookie");
  assert.deepEqual(await response.json(), { error: "request_failed" });
});
test("logout clears all credentials and organization selection never exposes JWTs", async () => {
  const session = `${cookie.access}=synthetic-access`;
  const logout = await identityGateway(
    request("auth/logout", "POST", {}, session),
    "auth/logout",
    async () => new Response(null, { status: 204 }),
  );
  assert.equal(logout.status, 204);
  assert.equal(logout.cookies.get(cookie.access)?.value, "");
  const org = "11111111-1111-4111-8111-111111111111";
  const switched = await identityGateway(
    request(
      "auth/switch-organization",
      "POST",
      { organization_id: org },
      session,
    ),
    "auth/switch-organization",
    async () =>
      json({ access_token: tokens.access_token, organization_id: org }),
  );
  assert.deepEqual(await switched.json(), { organization_id: org });
});
test("host-prefixed production cookies are isolated from development cookies", () => {
  assert.match(authCookieNames(true).access, /^__Host-/);
  assert.doesNotMatch(authCookieNames(false).access, /^__Host-/);
});

test("origin validation uses the actual Host authority when Next normalizes localhost", () => {
  const request = new Request("http://localhost:3106/api/v1/auth/login", {
    headers: { host: "127.0.0.1:3106", origin: "http://127.0.0.1:3106" },
  });
  assert.equal(mutationOriginAllowed(request), true);
  request.headers.set("origin", "https://evil.example");
  request.headers.set("x-forwarded-host", "evil.example");
  assert.equal(mutationOriginAllowed(request), false);
});
test("entry serialization retains false and zero, omits optional unknown values, and requires explicit missing-data reasons", () => {
  const section: Section = {
    kind: "clinical",
    write_role_ids: null,
    attestation_required: true,
    key: "medical",
    label: "Medical",
    enabled: true,
    identity_roles: ["doctor"],
    role_ids: [],
    fields: [
      {
        key: "zero",
        label: "Score",
        type: "number",
        required: true,
        choices: [],
      },
      {
        key: "answer",
        label: "Answer",
        type: "boolean",
        required: true,
        choices: [],
      },
      {
        key: "note",
        label: "Note",
        type: "text",
        required: false,
        choices: [],
      },
    ],
  };
  const form = new FormData();
  form.set("zero", "0");
  form.set("answer", "false");
  assert.deepEqual(collectEntryValues(section, form), {
    zero: { status: "present", value: 0 },
    answer: { status: "present", value: false },
  });
  form.set("zero__status", "not_assessed");
  assert.throws(() => collectEntryValues(section, form));
  form.set("zero__reason", "Patient unavailable");
  assert.deepEqual(collectEntryValues(section, form).zero, {
    status: "not_assessed",
    reason: "Patient unavailable",
  });
});
test("Zustand identity UI is isolated per provider and resets facility selection", () => {
  const first = createIdentityUI(),
    second = createIdentityUI();
  first.getState().selectOrganization("facility-one");
  assert.equal(second.getState().pendingOrganization, null);
  first.getState().reset();
  assert.equal(first.getState().pendingOrganization, null);
});

test("configuration lifecycle endpoints pass through the authenticated gateway", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  for (const action of ["clone", "publish", "validate"])
    assert.equal(
      allowedGatewayPath(`journey/config/templates/${id}/${action}`, "POST"),
      true,
    );
  assert.equal(
    allowedGatewayPath(`journey/config/templates/${id}`, "PUT"),
    true,
  );
  assert.equal(
    allowedGatewayPath(`journey/config/brands/${id}/revisions`, "POST"),
    true,
  );
  assert.equal(
    allowedGatewayPath(`journey/config/templates/${id}`, "GET"),
    true,
  );
  assert.equal(
    allowedGatewayPath(`journey/config/templates/${id}/unexpected`, "POST"),
    false,
  );
});

test("multiple choice and radio answers retain structured values and reject invented choices", () => {
  const section: Section = {
    kind: "clinical",
    write_role_ids: null,
    attestation_required: true,
    key: "local_section",
    label: "Local section",
    enabled: true,
    identity_roles: ["doctor"],
    role_ids: [],
    fields: [
      {
        key: "services",
        label: "Services",
        type: "multichoice",
        required: true,
        choices: ["Renal", "Nutrition"],
      },
      {
        key: "priority",
        label: "Priority",
        type: "radio",
        required: true,
        choices: ["Routine", "Urgent"],
      },
    ],
  };
  const data = new FormData();
  data.append("services", "Renal");
  data.append("services", "Nutrition");
  data.set("priority", "Urgent");
  assert.deepEqual(collectEntryValues(section, data), {
    services: { status: "present", value: ["Renal", "Nutrition"] },
    priority: { status: "present", value: "Urgent" },
  });
  data.append("services", "Unapproved");
  assert.throws(() => collectEntryValues(section, data), /available options/);
});

test("logo uploads use the backend's 2 MiB limit without expanding other request limits", async () => {
  const upload = (path: string, size: number) =>
    new NextRequest(base + path, {
      method: "POST",
      headers: {
        origin: "https://ccu360.health",
        "content-type": "image/png",
        cookie: `${cookie.access}=synthetic-access`,
      },
      body: new Uint8Array(size),
    });
  let received = 0;
  const logo = await identityGateway(
    upload("journey/config/logos", 1_000_000),
    "journey/config/logos",
    async (_url, init) => {
      received = (init?.body as Uint8Array).byteLength;
      return json({ id: "11111111-1111-4111-8111-111111111111" }, 201);
    },
  );
  assert.equal(logo.status, 201);
  assert.equal(received, 1_000_000);
  assert.equal(
    (
      await identityGateway(
        upload("journey/config/logos", 2_097_153),
        "journey/config/logos",
        async () => {
          throw new Error("Should not forward oversized logo");
        },
      )
    ).status,
    413,
  );
  assert.equal(
    (
      await identityGateway(
        upload("journey/config/brands", 600_001),
        "journey/config/brands",
        async () => {
          throw new Error("Should not forward oversized JSON");
        },
      )
    ).status,
    413,
  );
});

test("shared-ledger gateway accepts bounded section pages and keeps demographic searches out of URL queries", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  assert.equal(allowedGatewayPath("journey/access", "GET"), true);
  assert.equal(allowedGatewayPath("journey/patients/directory", "POST"), true);
  assert.equal(allowedGatewayPath("journey/patients/directory", "GET"), false);
  assert.equal(
    allowedGatewayPath(
      `journey/encounters/${id}/entries/${id}/takeover`,
      "POST",
    ),
    true,
  );
  for (const kind of ["professions", "responsibilities"]) {
    assert.equal(allowedGatewayPath(`workforce/${kind}`, "GET"), true);
    assert.equal(allowedGatewayPath(`workforce/${kind}/${id}`, "PATCH"), true);
  }
  const path = `journey/encounters/${id}/records/entries`;
  assert.equal(
    validGatewayQuery(
      path,
      new URLSearchParams(
        "section_key=reception_intake&current_only=1&limit=20",
      ),
    ),
    true,
  );
  for (const query of [
    "section_key=../patient",
    "section_key=intake&section_key=doctor",
    "current_only=999",
    "patient_name=Sensitive",
  ]) {
    assert.equal(validGatewayQuery(path, new URLSearchParams(query)), false);
  }
  assert.equal(
    validGatewayQuery("journey/inbox", new URLSearchParams("current_only=1")),
    false,
  );
});

test("reception gateway keeps patient searches in POST bodies and limits profile mutation paths", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  for (const path of [
    "access",
    `patients/${id}`,
    `patients/${id}/visits`,
    `patients/${id}/journeys`,
    `patients/${id}/revisions`,
    `arrivals/${id}`,
  ])
    assert.equal(allowedGatewayPath(`journey/reception/${path}`, "GET"), true);
  for (const path of [
    "patients",
    "patients/search",
    "patients/duplicates",
    "arrivals",
    "arrivals/search",
    `arrivals/${id}/forms`,
    `arrivals/${id}/cancel`,
  ])
    assert.equal(allowedGatewayPath(`journey/reception/${path}`, "POST"), true);
  assert.equal(
    allowedGatewayPath(`journey/reception/patients/${id}`, "PATCH"),
    true,
  );
  assert.equal(
    allowedGatewayPath(`journey/reception/patients/${id}`, "DELETE"),
    false,
  );
  assert.equal(
    allowedGatewayPath("journey/reception/patients/search", "GET"),
    false,
  );
  assert.equal(
    allowedGatewayPath(`journey/reception/arrivals/${id}`, "PATCH"),
    false,
  );
  assert.equal(
    validGatewayQuery(
      "journey/reception/patients/search",
      new URLSearchParams("query=Sensitive"),
    ),
    false,
  );
});

test("phone and rota gateway routes allow only explicit operations and never public credential queries", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  for (const [path, method] of [
    ["auth/phone", "GET"], ["auth/phone", "DELETE"],
    ["auth/phone/challenges", "POST"], ["auth/phone/verify", "POST"],
    ["workforce/rota", "GET"], ["workforce/rota", "POST"],
    [`workforce/rota/drafts/${id}`, "GET"], [`workforce/rota/drafts/${id}`, "PUT"],
    [`workforce/rota/drafts/${id}/preview`, "POST"], [`workforce/rota/drafts/${id}/import`, "POST"],
    [`workforce/rota/drafts/${id}/publish`, "POST"], ["workforce/rota/resolve", "POST"],
    ["workforce/rota/mine", "GET"], ["workforce/handovers", "GET"],
    [`workforce/cases/${id}/handovers`, "POST"], [`workforce/handovers/${id}/acknowledge`, "POST"],
    ["messaging/policy", "GET"], ["messaging/policy", "PUT"], ["messaging/deliveries", "GET"],
  ]) assert.equal(allowedGatewayPath(path, method), true, `${method} ${path}`);
  for (const [path, method] of [
    ["auth/phone/verify", "GET"], ["auth/phone/challenges", "GET"],
    ["workforce/rota/resolve", "GET"], [`workforce/rota/drafts/${id}/publish`, "PUT"],
    ["messaging/deliveries", "POST"], ["messaging/policy", "DELETE"],
  ]) assert.equal(allowedGatewayPath(path, method), false, `${method} ${path}`);
  assert.equal(validGatewayQuery("auth/phone", new URLSearchParams({phone_number:"+254712345678"})), false);
  assert.equal(validGatewayQuery("auth/phone/verify", new URLSearchParams({code:"123456"})), false);
});

test("structured consultation gateway has narrow methods and bounded nonclinical URL filters", () => {
  const id="00000000-0000-4000-8000-000000000001";
  for (const [path,method] of [["connect360/capabilities","GET"],["connect360/consultations","GET"],["connect360/consultations","POST"],[`connect360/consultations/${id}`,"GET"],[`connect360/consultations/${id}`,"PUT"],[`connect360/consultations/${id}/transitions`,"POST"],[`connect360/consultations/${id}/actions`,"POST"],[`connect360/directory/${id}`,"GET"],["auth/notification-preferences","GET"],["auth/notification-preferences","PUT"]]) assert.equal(allowedGatewayPath(path,method),true,`${method} ${path}`);
  for (const [path,method] of [[`connect360/consultations/${id}`,"DELETE"],[`connect360/consultations/${id}/transitions`,"GET"],["messaging/receipts/relay","POST"]])assert.equal(allowedGatewayPath(path,method),false);
  assert.equal(validGatewayQuery("connect360/consultations",new URLSearchParams({encounter_id:id,active_only:"1",offset:"0",limit:"9"})),true);
  assert.equal(validGatewayQuery(`connect360/consultations/${id}`,new URLSearchParams({history_offset:"50",history_limit:"50"})),true);
  assert.equal(validGatewayQuery("connect360/consultations",new URLSearchParams({question:"private clinical question"})),false);
});

test('orchestration gateway protects signed ingress and permits only scoped review/admin commands',()=>{
 const id='00000000-0000-4000-8000-000000000001';
 for(const [path,method] of [['orchestration/capabilities','GET'],['orchestration/policy','PUT'],['orchestration/timers','GET'],[`orchestration/timers/${id}/retry`,'POST'],['orchestration/workflows','GET'],[`orchestration/workflows/${id}/commands`,'POST'],['integrations/sources','POST'],[`integrations/sources/${id}`,'PUT'],[`integrations/sources/${id}/mappings`,'POST'],[`integrations/quarantine/${id}/release`,'POST']])assert.equal(allowedGatewayPath(path,method),true);
 for(const [path,method] of [[`integrations/lab/${id}/${id}/events`,'POST'],['integrations/sources','DELETE'],[`orchestration/workflows/${id}`,'PUT'],[`orchestration/workflows/${id}/commands`,'GET']])assert.equal(allowedGatewayPath(path,method),false);
 assert.equal(validGatewayQuery('orchestration/workflows',new URLSearchParams({encounter_id:id,limit:'9'})),true);
 assert.equal(validGatewayQuery('orchestration/workflows',new URLSearchParams({patient_name:'Private'})),false);
 assert.equal(validGatewayQuery('integrations/sources',new URLSearchParams({signing_secret:'secret'})),false);
});

test('agent gateway exposes only human controls and never service delegations or keys',()=>{
 const id='00000000-0000-4000-8000-000000000001';
 for(const [path,method] of [['agent/capabilities','GET'],['agent/runs','POST'],['agent/runs','GET'],[`agent/options/${id}`,'GET'],[`agent/runs/${id}`,'GET'],[`agent/runs/${id}/decisions`,'POST'],['agent/policy','PUT']])assert.equal(allowedGatewayPath(path,method),true);
 for(const path of ['internal/agent/delegations','internal/agent/jobs/model-permit','internal/agent/mcp/journey/invoke'])assert.equal(allowedGatewayPath(path,'POST'),false);
 assert.equal(allowedGatewayPath(`agent/runs/${id}`,'DELETE'),false);
 assert.equal(validGatewayQuery('agent/runs',new URLSearchParams({encounter_id:id,offset:'0',limit:'9'})),true);
 assert.equal(validGatewayQuery('agent/runs',new URLSearchParams({prompt:'private text'})),false);
});

test('Output360 gateway restricts methods and keeps download capabilities out of URLs',()=>{
 const id='00000000-0000-4000-8000-000000000001';
 for(const [path,method] of [['output360/capabilities','GET'],['output360/templates','GET'],['output360/templates','POST'],['output360/reports','POST'],['output360/reports','GET'],[`output360/reports/${id}`,'GET'],[`output360/reports/${id}/decisions`,'POST'],[`output360/reports/${id}/tickets`,'POST'],[`output360/reports/${id}/download`,'POST']])assert.equal(allowedGatewayPath(path,method),true);
 for(const [path,method] of [[`output360/reports/${id}/download`,'GET'],[`output360/reports/${id}`,'DELETE'],['output360/templates','PUT']])assert.equal(allowedGatewayPath(path,method),false);
 assert.equal(validGatewayQuery('output360/reports',new URLSearchParams({encounter_id:id,limit:'9'})),true);
 for(const key of ['token','object_key','patient_name','storage_secret'])assert.equal(validGatewayQuery('output360/reports',new URLSearchParams({[key]:'private'})),false);
});

test('Output360 downloads stream authenticated PDFs through the private BFF boundary',async()=>{
 const id='00000000-0000-4000-8000-000000000001';
 const path=`output360/reports/${id}/download`;
 let authorized=false;
 const upstream=new Response(new ReadableStream<Uint8Array>({start(controller){controller.enqueue(new TextEncoder().encode('%PDF-synthetic'));controller.close();}}),{headers:{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="ccu360-${id}-draft.pdf"`,'X-Content-SHA256':'a'.repeat(64)}});
 const response=await identityGateway(request(path,'POST',{token:'synthetic-one-use-ticket'},`${cookie.access}=synthetic-access`),path,async(_url,init)=>{authorized=new Headers(init?.headers).get('Authorization')==='Bearer synthetic-access';return upstream;});
 assert.equal(authorized,true);
 assert.equal(response.headers.get('content-type'),'application/pdf');
 assert.match(response.headers.get('cache-control')??'',/\bno-store\b/);
 assert.match(response.headers.get('content-disposition')??'',/^attachment/);
 assert.equal(response.headers.get('x-content-sha256'),'a'.repeat(64));
 assert.equal(response.headers.get('set-cookie'),null);
 assert.equal(response.headers.get('content-length'),null);
 assert.equal(response.bodyUsed,false);
 assert.equal(await response.text(),'%PDF-synthetic');
});

test('operational metrics and qualification fixtures are never browser gateway routes',()=>{
 for(const method of ['GET','POST','PUT','DELETE']){
  assert.equal(allowedGatewayPath('internal/metrics',method),false);
  assert.equal(allowedGatewayPath('qualification/recovery-fixture',method),false);
 }
});


test("rota publication gateway exposes only explicit snapshot, readiness and repair methods", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  for (const path of ["workforce/rota/current", `workforce/rota/revisions/${id}`, `workforce/rota/drafts/${id}/readiness`, "workforce/rota/events/status"]) {
    assert.equal(allowedGatewayPath(path, "GET"), true);
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) assert.equal(allowedGatewayPath(path, method), false);
  }
  assert.equal(allowedGatewayPath(`workforce/rota/events/${id}/retry`, "POST"), true);
  assert.equal(allowedGatewayPath(`workforce/rota/events/${id}/retry`, "GET"), false);
  assert.equal(allowedGatewayPath("workforce/rota/drafts/not-an-id/readiness", "GET"), false);
});


test("rota readiness query binds exactly one positive draft version", () => {
  const path = "workforce/rota/drafts/00000000-0000-4000-8000-000000000001/readiness";
  assert.equal(validGatewayQuery(path, new URLSearchParams("expected_version=1")), true);
  for (const query of ["expected_version=0", "expected_version=-1", "expected_version=1.5", "expected_version=1&expected_version=2", "expected_version=1&access_token=secret"])
    assert.equal(validGatewayQuery(path, new URLSearchParams(query)), false);
  assert.equal(validGatewayQuery("workforce/rota/current", new URLSearchParams("expected_version=1")), false);
});
