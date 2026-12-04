import { z } from "zod";
export const kinds = {
  "admission-summary": "Admission summary",
  "daily-journey-digest": "Daily journey digest",
  "actions-and-consultations": "Actions & consultations",
  "shift-handover": "Shift handover",
  "discharge-transfer-summary": "Discharge / transfer summary",
  "audit-provenance": "Audit & provenance",
} as const;
export const findings: Record<string, string> = {
  unattested_source: "Current source documentation needs attestation.",
  no_documentation_in_window: "No documentation in this time window.",
  missing_source_values: "Required source values are missing.",
  unverified_observations: "Observations need verification.",
  conflicting_verification: "Verification decisions conflict.",
  encounter_not_closed: "This encounter is still open.",
};
export const template = z.object({
  id: z.string().uuid(),
  code: z.string(),
  revision: z.number(),
  kind: z.string(),
  title: z.string(),
  footer: z.string(),
});
export const templateList = z.object({ items: z.array(template) });
export const report = z.object({
  id: z.string().uuid(),
  encounter_id: z.string().uuid(),
  template_id: z.string().uuid(),
  source_version: z.number(),
  created_at: z.string(),
  retain_until: z.string(),
  window_start: z.string(),
  window_end: z.string(),
});
export const state = z.object({
  state: z.string(),
  version: z.number(),
  failure_code: z.string().nullable(),
  legal_hold: z.boolean(),
});
export const reportList = z.object({
  items: z.array(z.object({ report, state })),
});
export const detail = z.object({
  report,
  state,
  stale: z.boolean(),
  can_attest: z.boolean(),
  snapshot: z.object({
    template,
    findings: z.array(z.string()),
    entries: z.array(
      z.object({
        id: z.string(),
        section_key: z.string(),
        status: z.string(),
        author: z.object({ display_name: z.string(), profession: z.string() }),
        recorded_at: z.string(),
        values: z.record(z.string(), z.unknown()),
      }),
    ),
    tasks: z.array(
      z.object({ id: z.string(), title: z.string(), status: z.string() }),
    ),
  }),
  artifacts: z.array(
    z.object({
      id: z.string().uuid(),
      phase: z.string(),
      pdf_hash: z.string(),
      created_at: z.string(),
    }),
  ),
  history: z.array(
    z.object({
      action: z.string(),
      at: z.string(),
      actor: z.object({
        display_name: z.string().optional(),
        profession: z.string().optional(),
        type: z.string().optional(),
      }),
    }),
  ),
});
export const capabilities = z.object({
  enabled: z.boolean(),
  worker_enabled: z.boolean(),
  storage_configured: z.boolean(),
  retention_configured: z.boolean(),
});
export const options = z.object({
  source_version: z.number(),
  roles: z.array(z.object({ id: z.string(), name: z.string() })),
});
