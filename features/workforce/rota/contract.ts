import { z } from "zod";
export const slotSchema = z.object({
  key: z.string().uuid(),
  membership_id: z.string().uuid(),
  role_id: z.string().nullable(),
  department_id: z.string().nullable(),
  specialty: z.string(),
  kind: z.enum(["covering", "on_call", "backup", "leave"]),
  shift_code: z.string(),
  starts_at: z.string(),
  ends_at: z.string(),
  replaces_key: z.string().nullable(),
});
export const definitionSchema = z.object({
  timezone: z.string(),
  handover_lead_minutes: z.number(),
  shift_codes: z.array(z.object({ code: z.string(), label: z.string() })),
  specialties: z.array(
    z.object({
      code: z.string(),
      label: z.string(),
      qualified_membership_ids: z.array(z.string()),
    }),
  ),
  slots: z.array(slotSchema),
});
export type Definition = z.infer<typeof definitionSchema>;
export const draftSchema = z.object({
  id: z.string(),
  name: z.string(),
  version: z.number(),
  definition: definitionSchema,
});
export const listSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      version: z.number(),
      slots: z.number(),
      updated_at: z.string(),
    }),
  ),
  head_version: z.number(),
  active_revision_id: z.string().nullable(),
  import_enabled: z.boolean(),
  publishing_enabled: z.boolean(),
});
export const empty: Definition = {
  timezone: "Africa/Nairobi",
  handover_lead_minutes: 30,
  shift_codes: [],
  specialties: [],
  slots: [],
};
export const previewSchema = z.object({
  valid: z.boolean(),
  rows: z.number(),
  preview_hash: z.string(),
  errors: z.array(z.object({ row: z.number(), code: z.string() })),
});
export const resolveSchema = z.object({
  state: z.string(),
  reason: z.string().nullable(),
  priority: z.string().nullable(),
  candidates: z.array(
    z.object({
      membership_id: z.string(),
      display_name: z.string(),
      ends_at: z.string(),
    }),
  ),
});

export const readinessSchema = z.object({
  draft_version: z.number(),
  head_version: z.number(),
  valid: z.boolean(),
  publishing_enabled: z.boolean(),
  issues: z.array(z.string()),
});
export const currentSchema = z.object({
  head_version: z.number(),
  schedule: z
    .object({
      id: z.string(),
      name: z.string(),
      revision: z.number(),
      definition: definitionSchema,
      content_hash: z.string(),
      created_at: z.string(),
    })
    .nullable(),
});
