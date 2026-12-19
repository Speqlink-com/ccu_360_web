import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authCookieNames } from "./auth-cookies";
import { sessionTokens } from "../api/identity-contract";
import {
  safeValidationIssues,
  type ValidationIssue,
} from "../api/problem-contract";
import { signedNetworkHeaders } from "./network-observation";

const uuid = "[0-9a-fA-F-]{36}";
const readRoutes = [
  /^auth\/(me|sessions|tenant-context)$/,
  /^identity\/(providers|users|audit|email-deliveries)$/,
  new RegExp(`^identity/providers/${uuid}/members$`),
  /^workforce\/(departments|roles|assignments|coverage|audit|staff|professions|responsibilities)$/,
  new RegExp(`^workforce/cases/${uuid}/coverage$`),
  /^journey\/(inbox|published-templates|team-options|access-audit|access)$/,
  /^journey\/config\/(baseline|brands|templates)$/,
  new RegExp(`^journey/config/logos/${uuid}$`),
  new RegExp(`^journey/config/(templates|brands)/${uuid}$`),
  new RegExp(
    `^journey/encounters/${uuid}(/records/(entries|observations|verifications|tasks|handovers|timeline)|/evidence/(verify|bundle)|/outputs/${uuid}(/manifest)?)?$`,
  ),
];
const writeRoutes = [
  /^auth\/(login|refresh|logout|logout-all|profile|switch-organization|password\/(forgot|reset|change)|invitations\/accept|mfa\/(verify|totp\/start|totp\/confirm|recovery-codes|disable))$/,
  new RegExp(`^auth/sessions/${uuid}$`),
  /^identity\/(ahs\/invitations|providers)$/,
  new RegExp(
    `^identity/(users/${uuid}|ahs/invitations/${uuid}|providers/${uuid}(/invitations(/${uuid})?|/members/${uuid})?)$`,
  ),
  /^workforce\/(departments|roles|assignments|professions|responsibilities)$/,
  new RegExp(
    `^workforce/(departments|roles|assignments|professions|responsibilities)/${uuid}$`,
  ),
  new RegExp(`^workforce/staff/${uuid}/(availability|profession)$`),
  /^journey\/(patients(\/(search|directory))?|encounters)$/,
  /^journey\/config\/(logos|brands|templates)$/,
  new RegExp(`^journey/config/templates/${uuid}/publish$`),
  new RegExp(
    `^journey/encounters/${uuid}/(entries|comments|care-team|observations(/verify)?|tasks|close|outputs|handover-acknowledgements|entries/${uuid}/(attest|takeover)|tasks/${uuid}/(transitions|reassign))$`,
  ),
];
export function allowedGatewayPath(path: string, method: string) {
  if (featureGatewayPath(path, method)) return true;
  return (
    !path.includes("..") &&
    !path.includes("%") &&
    (method === "GET"
      ? readRoutes
      : ["POST", "PATCH", "DELETE", "PUT"].includes(method)
        ? writeRoutes
        : []
    ).some((pattern) => pattern.test(path))
  );
}
// Keep new feature methods explicit: a readable resource is not implicitly writable.
export function featureGatewayPath(path: string, method: string) {
  const routes: Record<string, RegExp[]> = {
    GET: [
      /^output360\/(capabilities|templates|reports|status|retention)$/,
      new RegExp(`^output360/(reports|options)/${uuid}$`),
      /^agent\/(capabilities|policy|status|runs)$/,
      /^agent\/(briefings|updates)$/,
      /^agent\/assistant\/capabilities$/,
      new RegExp(`^agent/briefings/${uuid}$`),
      new RegExp(`^agent/(runs|options)/${uuid}$`),
      /^orchestration\/(capabilities|policy|status|timers|workflows)$/,
      new RegExp(`^orchestration/workflows/${uuid}$`),
      /^integrations\/(sources|quarantine)$/,
      /^auth\/notification-preferences$/,
      /^connect360\/(capabilities|consultations)$/,
      new RegExp(`^connect360/(consultations|directory)/${uuid}$`),
      /^auth\/phone$/,
      /^messaging\/(policy|deliveries|status)$/,
      /^workforce\/(rota(\/(mine|revisions|current|events\/status))?|handovers)$/,
      new RegExp(`^workforce/rota/revisions/${uuid}$`),
      new RegExp(`^workforce/rota/drafts/${uuid}/readiness$`),
      new RegExp(`^workforce/rota/drafts/${uuid}$`),
      new RegExp(`^workforce/cases/${uuid}/responsible$`),
      /^journey\/(queue|shift)$/,
      new RegExp(`^journey/encounters/${uuid}/document$`),
      new RegExp(`^journey/encounters/${uuid}/attachments/${uuid}$`),
      /^journey\/reception\/access$/,
      new RegExp(
        `^journey/reception/patients/${uuid}(/(visits|journeys|revisions))?$`,
      ),
      new RegExp(`^journey/reception/arrivals/${uuid}$`),
      /^worksite\/(status|policy|sites|networks)$/,
      /^communication\/(colleagues|conversations|events)$/,
      new RegExp(
        `^communication/conversations/${uuid}(/members|/messages(/${uuid}/revisions)?)?$`,
      ),
    ],
    POST: [
      /^output360\/(templates|reports)$/,
      new RegExp(`^output360/reports/${uuid}/(decisions|tickets|download)$`),
      /^agent\/runs$/,
      /^agent\/assistant\/questions$/,
      new RegExp(`^agent/runs/${uuid}/decisions$`),
      new RegExp(`^orchestration/timers/${uuid}/retry$`),
      /^integrations\/sources$/,
      new RegExp(`^integrations/sources/${uuid}/mappings$`),
      new RegExp(`^integrations/quarantine/${uuid}/release$`),
      new RegExp(`^orchestration/workflows/${uuid}/commands$`),
      /^connect360\/consultations$/,
      new RegExp(`^connect360/consultations/${uuid}/(transitions|actions)$`),
      new RegExp(`^messaging/deliveries/${uuid}/reconcile$`),
      /^auth\/phone\/(challenges|verify)$/,
      /^workforce\/rota(\/resolve)?$/,
      new RegExp(`^workforce/rota/events/${uuid}/retry$`),
      new RegExp(`^workforce/rota/drafts/${uuid}/(preview|import|publish)$`),
      new RegExp(`^workforce/cases/${uuid}/(responsible|handovers)$`),
      new RegExp(`^workforce/handovers/${uuid}/acknowledge$`),
      new RegExp(`^journey/encounters/${uuid}/attachments$`),
      new RegExp(
        `^journey/encounters/${uuid}/sections/[a-z][a-z0-9_]{1,49}/work$`,
      ),
      /^journey\/reception\/(patients(\/(search|duplicates))?|arrivals(\/search)?)$/,
      new RegExp(`^journey/reception/arrivals/${uuid}/(forms|cancel)$`),
      new RegExp(`^journey/config/templates/${uuid}/(clone|validate)$`),
      new RegExp(`^journey/config/brands/${uuid}/revisions$`),
      /^worksite\/(sites|networks|location\/(challenges|attestations))$/,
      /^communication\/(conversations|realtime\/tickets)$/,
      new RegExp(
        `^communication/conversations/${uuid}/(messages|claim-ownership|messages/${uuid}/redact)$`,
      ),
    ],
    PUT: [
      /^agent\/policy$/,
      /^orchestration\/policy$/,
      new RegExp(`^integrations/sources/${uuid}$`),
      /^auth\/notification-preferences$/,
      new RegExp(`^connect360/consultations/${uuid}$`),
      /^messaging\/policy$/,
      new RegExp(`^workforce/rota/drafts/${uuid}$`),
      /^journey\/shift$/,
      new RegExp(`^journey/config/templates/${uuid}$`),
      /^worksite\/policy$/,
      new RegExp(`^worksite/sites/${uuid}$`),
      new RegExp(
        `^communication/conversations/${uuid}/(members|read-receipt)$`,
      ),
    ],
    DELETE: [
      /^auth\/phone$/,
      new RegExp(`^workforce/rota/drafts/${uuid}$`),
    ],
    PATCH: [
      new RegExp(`^journey/reception/patients/${uuid}$`),
      new RegExp(`^journey/config/(templates|brands)/${uuid}$`),
      new RegExp(`^worksite/networks/${uuid}$`),
      new RegExp(`^communication/conversations/${uuid}/messages/${uuid}$`),
    ],
  };
  return (
    !path.includes("%") &&
    (routes[method] ?? []).some((pattern) => pattern.test(path))
  );
}
export function validGatewayQuery(path: string, query: URLSearchParams) {
  const allowed = new Set(["offset", "limit"]);
  const queue = path === "journey/queue";
  const rotaReadiness = new RegExp(`^workforce/rota/drafts/${uuid}/readiness$`).test(path);
  if (rotaReadiness) allowed.add("expected_version");
  if (path === "output360/reports") allowed.add("encounter_id");
  if(path === "agent/runs") allowed.add("encounter_id");
  if(/^orchestration\/workflows\/[0-9a-f-]{36}$/.test(path)){allowed.add("history_offset");allowed.add("history_limit");}
  if(path === "orchestration/workflows") allowed.add("encounter_id");
  if (path === "connect360/consultations") {allowed.add("encounter_id");allowed.add("active_only");}
  if (/^connect360\/consultations\/[0-9a-f-]{36}$/.test(path)){allowed.add("history_offset");allowed.add("history_limit");}
  if (queue)
    for (const key of ["mine", "state", "department_id", "encounter_id"])
      allowed.add(key);
  if (path === "communication/events") allowed.add("after_sequence");
  if (new RegExp(`^communication/conversations/${uuid}/messages$`).test(path))
    allowed.add("before_sequence");
  const entryQuery = new RegExp(
    `^journey/encounters/${uuid}/records/entries$`,
  ).test(path);
  if (entryQuery) {
    allowed.add("section_key");
    allowed.add("current_only");
  }
  return [...query.keys()].every((key) => {
    const value = query.get(key)!;
    if(path === "output360/reports" && key === "encounter_id") return query.getAll(key).length === 1 && z.string().uuid().safeParse(value).success;
    if(path === "agent/runs" && key === "encounter_id") return query.getAll(key).length === 1 && z.string().uuid().safeParse(value).success;
    if(path === "orchestration/workflows" && key === "encounter_id") return query.getAll(key).length === 1 && z.string().uuid().safeParse(value).success;
    if(path === "connect360/consultations" && key === "active_only")return query.getAll(key).length===1&&/^(0|1|true|false)$/.test(value);
    if (path === "connect360/consultations" && key === "encounter_id") return query.getAll(key).length === 1 && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
    if (
      queue &&
      ["mine", "state", "department_id", "encounter_id"].includes(key)
    ) {
      if (query.getAll(key).length !== 1) return false;
      if (key === "mine") return /^(0|1|true|false)$/.test(value);
      if (key === "state")
        return ["ready", "claimed", "completed"].includes(value);
      return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        value,
      );
    }
    if (entryQuery && key === "section_key")
      return (
        query.getAll(key).length === 1 && /^[a-z][a-z0-9_]{1,63}$/.test(value)
      );
    if (entryQuery && key === "current_only")
      return query.getAll(key).length === 1 && /^(0|1|true|false)$/.test(value);
    if (rotaReadiness && key === "expected_version" && Number(value) < 1) return false;
    const maximum = key.endsWith("sequence")
      ? Number.MAX_SAFE_INTEGER
      : 99_999_999;
    return (
      allowed.has(key) &&
      query.getAll(key).length === 1 &&
      /^\d{1,16}$/.test(value) &&
      Number(value) <= maximum
    );
  });
}
export function mutationOriginAllowed(request: Request) {
  const origin = request.headers.get("origin");
  if (
    !origin ||
    ["cross-site", "same-site"].includes(
      request.headers.get("sec-fetch-site") ?? "",
    )
  )
    return false;
  try {
    const target = new URL(request.url);
    // Next may normalize a loopback request URL to localhost. Host remains the
    // browser's actual target authority. Never trust a forwarded-host supplied by a client.
    const authority = request.headers.get("host") ?? target.host;
    const expected = new URL(`${target.protocol}//${authority}`);
    return origin === expected.origin;
  } catch {
    return false;
  }
}
export function upstreamOrigin(
  value = process.env.API_PROXY_TARGET,
  production = process.env.NODE_ENV === "production",
) {
  const url = new URL(value || "https://api.ccu360.health");
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  )
    throw new Error("Invalid API origin");
  if (
    url.origin !== "https://api.ccu360.health" &&
    (production ||
      url.protocol !== "http:" ||
      !["localhost", "127.0.0.1"].includes(url.hostname))
  )
    throw new Error("Unapproved API origin");
  return url.origin;
}
const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  Pragma: "no-cache",
  Vary: "Cookie",
  "X-Content-Type-Options": "nosniff",
};
function error(
  status: number,
  code: string,
  requestId?: string | null,
  issues: ValidationIssue[] = [],
) {
  if (requestId && !/^[a-zA-Z0-9-]{1,64}$/.test(requestId))
    requestId = undefined;
  if (status >= 500 && !requestId) {
    requestId = crypto.randomUUID();
    console.error(
      JSON.stringify({ event: "api_gateway_failure", requestId, status }),
    );
  }
  return NextResponse.json(
    {
      error: code,
      ...(issues.length ? { issues } : {}),
      ...(requestId && /^[a-zA-Z0-9-]{1,64}$/.test(requestId)
        ? { requestId }
        : {}),
    },
    { status, headers: privateHeaders },
  );
}
async function boundedBody(request: Request, maximum = 600_000) {
  if (Number(request.headers.get("content-length")) > maximum)
    throw new Error("body_too_large");
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > maximum) {
      await reader.cancel();
      throw new Error("body_too_large");
    }
    chunks.push(part.value);
  }
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}
export async function identityGateway(
  request: NextRequest,
  path: string,
  fetcher: typeof fetch = fetch,
) {
  if (!allowedGatewayPath(path, request.method)) return error(404, "not_found");
  if (request.method !== "GET" && !mutationOriginAllowed(request))
    return error(403, "same_origin_required");
  const names = authCookieNames();
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    priority: "high" as const,
  };
  const clear = (response: NextResponse, keys = Object.values(names)) => {
    for (const key of keys)
      response.cookies.set(key, "", { ...cookieOptions, maxAge: 0 });
  };
  let access = request.cookies.get(names.access)?.value;
  let body: Uint8Array | string | undefined;
  try {
    if (request.method !== "GET") {
      const raw = await boundedBody(
        request,
        path.startsWith("workforce/rota")
          ? 4_000_000
          : path === "journey/config/logos"
          ? 2_097_152
          : /journey\/encounters\/[^/]+\/attachments$/.test(path)
            ? 2_900_000
            : 600_000,
      );
      if (path === "journey/config/logos") body = raw;
      else {
        if (
          raw.length &&
          !request.headers.get("content-type")?.startsWith("application/json")
        )
          return error(415, "json_required");
        let data: Record<string, unknown> = raw.length
          ? JSON.parse(new TextDecoder().decode(raw))
          : {};
        if (!data || Array.isArray(data) || typeof data !== "object")
          return error(400, "invalid_request");
        if (path === "auth/refresh") {
          const refresh = request.cookies.get(names.refresh)?.value;
          if (!refresh) return error(401, "authentication_required");
          data = { refresh_token: refresh };
        }
        if (path === "auth/mfa/verify")
          data = {
            code: data.code,
            challenge_token: request.cookies.get(names.challenge)?.value ?? "",
          };
        if (path.startsWith("auth/mfa/totp/"))
          access = request.cookies.get(names.enrollment)?.value ?? access;
        body = JSON.stringify(data);
      }
    }
  } catch (e) {
    return error(
      e instanceof Error && e.message === "body_too_large" ? 413 : 400,
      e instanceof Error && e.message === "body_too_large"
        ? "request_body_too_large"
        : "invalid_request",
    );
  }
  const publicPath = [
    "auth/login",
    "auth/refresh",
    "auth/mfa/verify",
    "auth/password/forgot",
    "auth/password/reset",
    "auth/invitations/accept",
  ].includes(path);
  if (!publicPath && !access) return error(401, "authentication_required");
  const query = new URL(request.url).searchParams;
  if (!validGatewayQuery(path, query)) return error(400, "invalid_pagination");
  let upstream: Response;
  try {
    upstream = await fetcher(
      `${upstreamOrigin()}/api/v1/${path}${query.size ? "?" + query.toString() : ""}`,
      {
        method: request.method,
        body: body as BodyInit | undefined,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(20_000),
        headers: {
          Accept: "application/json",
          ...(body !== undefined
            ? {
                "Content-Type":
                  path === "journey/config/logos"
                    ? "application/octet-stream"
                    : "application/json",
              }
            : {}),
          ...(access && !publicPath
            ? { Authorization: `Bearer ${access}` }
            : {}),
          // Ticket origin must match the actual browser, never the API/BFF origin.
          ...(path === "communication/realtime/tickets"
            ? { Origin: request.headers.get("origin")! }
            : {}),
          ...signedNetworkHeaders(request, path, body),
        },
      },
    );
  } catch (failure) {
    const timedOut =
      failure instanceof DOMException && failure.name === "TimeoutError";
    return error(
      timedOut ? 504 : 503,
      timedOut ? "upstream_timeout" : "service_unavailable",
    );
  }
  if (!upstream.ok) {
    let code = "request_failed";
    let issues: ValidationIssue[] = [];
    try {
      const data: unknown = await upstream.json();
      if (!data || typeof data !== "object" || Array.isArray(data))
        throw new Error("invalid_problem");
      const problem = data as Record<string, unknown>;
      issues = safeValidationIssues(problem.errors);
      if (
        typeof (problem.title ?? problem.detail) === "string" &&
        /^[a-z][a-z0-9_]{0,100}$/.test(String(problem.title ?? problem.detail))
      )
        code = String(problem.title ?? problem.detail);
    } catch {
      /* No upstream body is logged. */
    }
    const response = error(
      upstream.status,
      code,
      upstream.headers.get("x-request-id"),
      issues,
    );
    const retry = upstream.headers.get("retry-after");
    if (retry && /^\d{1,6}$/.test(retry))
      response.headers.set("Retry-After", retry);
    if (path === "auth/refresh" && upstream.status === 401) clear(response);
    return response;
  }
  if (upstream.status === 204) {
    const response = new NextResponse(null, {
      status: 204,
      headers: privateHeaders,
    });
    if (path === "auth/logout" || path === "auth/logout-all") clear(response);
    return response;
  }
  if (!upstream.headers.get("content-type")?.includes("application/json")) {
    const response = new NextResponse(upstream.body, {
      headers: {
        ...privateHeaders,
        "Content-Type":
          upstream.headers.get("content-type") ?? "application/octet-stream",
        "Content-Security-Policy":
          "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
      },
    });
    for (const header of ["content-disposition", "x-content-sha256"]) {
      const value = upstream.headers.get(header);
      if (value) response.headers.set(header, value);
    }
    return response;
  }
  let data: Record<string, unknown>;
  try {
    const parsed: unknown = await upstream.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return error(502, "invalid_response");
    data = parsed as Record<string, unknown>;
  } catch {
    return error(502, "invalid_response");
  }
  if (
    [
      "auth/login",
      "auth/mfa/verify",
      "auth/mfa/totp/confirm",
      "auth/refresh",
    ].includes(path)
  ) {
    const token = sessionTokens.safeParse(data);
    if (token.success) {
      const codes =
        path === "auth/mfa/totp/confirm"
          ? z.array(z.string()).safeParse(data.recovery_codes)
          : null;
      const response = NextResponse.json(
        {
          step: "authenticated",
          ...(codes?.success ? { recovery_codes: codes.data } : {}),
        },
        { headers: privateHeaders },
      );
      clear(response);
      response.cookies.set(names.access, token.data.access_token, {
        ...cookieOptions,
        maxAge: token.data.expires_in,
      });
      response.cookies.set(names.refresh, token.data.refresh_token, {
        ...cookieOptions,
        maxAge: 30 * 86400,
      });
      return response;
    }
    for (const [flag, key, step] of [
      ["mfa_required", "challenge_token", "verify"],
      ["mfa_enrollment_required", "enrollment_token", "enroll"],
    ] as const) {
      if (
        path === "auth/login" &&
        data[flag] === true &&
        typeof data[key] === "string" &&
        data[key].length >= 32 &&
        data[key].length <= 256
      ) {
        const response = NextResponse.json(
          { step },
          { headers: privateHeaders },
        );
        clear(response);
        response.cookies.set(
          step === "verify" ? names.challenge : names.enrollment,
          data[key],
          { ...cookieOptions, maxAge: step === "verify" ? 300 : 600 },
        );
        return response;
      }
    }
    return error(502, "invalid_response");
  }
  if (path === "auth/switch-organization") {
    const parsed = z
      .object({
        access_token: z.string().min(20).max(4096),
        organization_id: z.string().uuid(),
      })
      .safeParse(data);
    if (!parsed.success) return error(502, "invalid_response");
    const response = NextResponse.json(
      { organization_id: parsed.data.organization_id },
      { headers: privateHeaders },
    );
    response.cookies.set(names.access, parsed.data.access_token, {
      ...cookieOptions,
      maxAge: 900,
    });
    return response;
  }
  const response = NextResponse.json(data, {
    status: upstream.status,
    headers: privateHeaders,
  });
  if (
    [
      "auth/password/change",
      "auth/password/reset",
      "auth/mfa/disable",
    ].includes(path)
  )
    clear(response);
  return response;
}
