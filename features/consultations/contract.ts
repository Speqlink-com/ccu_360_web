import { z } from "zod";
export const consultation = z.object({
  id: z.string().uuid(),
  encounter_id: z.string().uuid(),
  requested_by: z.string(),
  requesting_role_id: z.string(),
  target_role_id: z.string(),
  assigned_to: z.string().nullable(),
  specialty: z.string(),
  status: z.string(),
  version: z.number().int(),
  eta: z.string().nullable(),
  updated_at: z.string(),
  question: z.string().optional(),
  patient_name: z.string().optional(),
});
export const list = z.object({ items: z.array(consultation) });
export const capabilities = z.object({
  enabled: z.boolean(),
  can_order: z.boolean(),
  agent_execution: z.literal(false),
});
export const directory = z.object({
  items: z.array(
    z.object({ id: z.string(), name: z.string(), department_id: z.string() }),
  ),
  my_roles: z.array(z.object({ id: z.string(), name: z.string() })),
});
export const detail = z.object({
  consultation,
  history_has_more: z.boolean().optional(),
  history_offset: z.number().optional(),
  history: z.array(
    z.object({
      id: z.string(),
      version: z.number(),
      action: z.string(),
      actor_id: z.string(),
      recorded_at: z.string(),
      content: z.object({
        actor_snapshot: z
          .object({ display_name: z.string(), profession: z.string() })
          .optional(),
        note: z.string().optional(),
        question: z.string().optional(),
        status: z.string(),
        no_action_required: z.boolean().optional(),
      }),
    }),
  ),
  actions: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      status: z.string(),
      owner_role_id: z.string(),
      can_complete: z.boolean(),
      due_at: z.string().nullable(),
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
  encounter_version: z.number(),
  permissions: z.object({
    requester: z.boolean(),
    receiving: z.boolean(),
    manage: z.boolean(),
    create_actions: z.boolean(),
  }),
});
export const terminal = new Set(["completed", "cancelled", "declined"]);
