import { z } from "zod";
export const run = z.object({
  id: z.string().uuid(),
  encounter_id: z.string().uuid(),
  state: z.string(),
  version: z.number(),
  result_hash: z.string().nullable(),
  result_mode: z.string().nullable(),
  purpose: z.string(),
  created_at: z.string(),
  expires_at: z.string(),
  used_tokens: z.number(),
  reserved_tokens: z.number(),
});
export const capability = z.object({
  enabled: z.boolean(),
  worker_enabled: z.boolean(),
  tools_configured: z.boolean(),
  phi_egress: z.literal(false),
});
export const options = z.object({
  encounter_version: z.number(),
  active: z.boolean(),
  roles: z.array(z.object({ id: z.string(), name: z.string() })),
});
export const runList = z.object({ items: z.array(run) });
export const detail = z.object({
  run,
  stale: z.boolean(),
  can_approve: z.boolean(),
  suggestion: z
    .object({
      findings: z.array(z.string()),
      evidence: z.array(z.string()),
      proposal: z.enum(["none", "prepare_coordination_task"]),
      uncertainty: z.string(),
    })
    .nullable(),
  evidence: z.array(
    z.object({
      alias: z.string(),
      content_hash: z.string(),
      facts: z.object({
        adapter: z.string(),
        encounter_version: z.number(),
        recorded_at: z.string(),
        values: z.record(z.string(), z.union([z.number(), z.boolean()])),
      }),
    }),
  ),
  history: z.array(
    z.object({
      version: z.number(),
      envelope: z.object({ action: z.string(), recorded_at: z.string() }),
      content: z.object({ reason: z.string().optional() }),
    }),
  ),
});
export const policyDefinition = z.object({
  allow_model_metadata: z.boolean(),
  model_name: z.string(),
  vendor_review_reference: z.string(),
  daily_runs: z.number(),
  daily_reserved_tokens: z.number(),
  max_run_tokens: z.number(),
  token_cost_ceiling_micro_usd: z.number(),
  daily_cost_budget_micro_usd: z.number(),
  evidence_ttl_seconds: z.number(),
  allow_task_proposals: z.boolean(),
});
export const policy = z.object({
  version: z.number(),
  enabled: z.boolean(),
  policy: z
    .object({ definition: policyDefinition, revision: z.number() })
    .nullable(),
});
export const findingLabels: Record<string, string> = {
  outstanding_actions: "Outstanding team actions",
  coverage_gap: "Current coverage needs attention",
  consultation_pending: "Consultation follow-up is pending",
  documentation_pending: "A source review is held",
  coordination_current: "No coordination gaps found in this snapshot",
  evidence_unavailable: "Some evidence could not be retrieved",
};
export const adapterLabels: Record<string, string> = {
  "patient-context": "Journey context",
  journey: "Team actions",
  "rota-directory": "Current coverage",
  "connect-consultations": "Consultations",
  "document-service": "Document readiness",
  "policy-knowledge": "Pinned policies",
};

export const valueLabels: Record<string, string> = {
  entry_count: "Recorded entries",
  observation_count: "Recorded observations",
  ledger_active: "Patient record active",
  outstanding_actions: "Open actions",
  completed_actions: "Completed actions",
  coverage_gap: "Coverage gap",
  eligible_staff_count: "Eligible on-duty staff",
  pending_consultations: "Pending consultations",
  output_count: "Saved document outputs",
  held_reviews: "Reviews on hold",
  policy_pinned: "Journey policy linked",
  template_version: "Published form version",
};
export const actionLabels: Record<string, string> = {
  requested: "Review requested",
  started: "Review started",
  delegation_issued: "Evidence access authorized",
  metadata_model_permitted: "Metadata model use authorized",
  result_recorded: "Review recorded",
  human_approve_task: "Task approved",
  human_reject: "Suggestion rejected",
  human_cancel: "Review cancelled",
  worker_interrupted_or_expired: "Review stopped or expired",
  execution_stopped: "Review stopped",
};
