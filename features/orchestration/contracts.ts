import { z } from "zod";
export const workflow = z.object({
  id: z.string().uuid(),
  encounter_id: z.string().uuid(),
  consultation_id: z.string().uuid().nullable(),
  state: z.string(),
  version: z.number(),
  target_role_id: z.string(),
  updated_at: z.string(),
});
export const workflowList = z.object({ items: z.array(workflow) });
export const capability = z.object({
  enabled: z.boolean(),
  agent_execution: z.literal(false),
});
export const workflowDetail = z.object({
  workflow,
  document_reference: z.string().nullable(),
  history_has_more: z.boolean(),
  history_offset: z.number(),
  history: z.array(
    z.object({
      id: z.string(),
      version: z.number(),
      envelope: z.object({
        action: z.string(),
        recorded_at: z.string(),
        actor: z.object({
          display_name: z.string().optional(),
          type: z.string().optional(),
          service: z.string().optional(),
        }),
      }),
      content: z.object({ reason: z.string().optional() }),
    }),
  ),
  coverage: z.object({
    state: z.string(),
    reason: z.string().nullable(),
    candidates: z.array(
      z.object({
        membership_id: z.string(),
        display_name: z.string(),
        ends_at: z.string(),
      }),
    ),
  }),
  permissions: z.object({
    acknowledge: z.boolean(),
    complete: z.boolean(),
    takeover: z.boolean(),
  }),
});
export const rule = z.object({
  target_role_id: z.string(),
  specialty: z.string(),
  max_result_age_minutes: z.number(),
  reminder_minutes: z.number(),
  max_reminders: z.number(),
  backup_role_id: z.string().nullable(),
});
export const policy = z.object({
  version: z.number(),
  enabled: z.boolean(),
  feature_enabled: z.boolean(),
  lab_ingest_enabled: z.boolean(),
  policy: z
    .object({ id: z.string(), revision: z.number(), definition: rule })
    .nullable(),
});
export const source = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  active: z.boolean(),
  version: z.number(),
});
export const sources = z.object({ items: z.array(source) });
export const quarantines = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      source_id: z.string(),
      source_revision: z.number(),
      status: z.string(),
      received_at: z.string(),
      decision: z.string(),
    }),
  ),
});
