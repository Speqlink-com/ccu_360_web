import { z } from "zod";

export const staffCapabilities = z.object({
  briefings_enabled: z.boolean().default(false),
  assistant_enabled: z.boolean().default(false),
});
const author = z.object({
  display_name: z.string().nullable(),
  profession: z.string().nullable().optional(),
  team_role_name: z.string().nullable().optional(),
});
const source = z.object({
  id: z.string().uuid(),
  hash: z.string(),
  observed_at: z.string(),
  recorded_at: z.string(),
  author,
});
export const recordedValue = z.object({
  status: z.string(),
  value: z.unknown().optional(),
  reason: z.string().nullable().optional(),
});
export const patientBriefing = z.object({
  encounter_id: z.string().uuid(),
  version: z.number(),
  source_head_hash: z.string(),
  patient_name: z.string(),
  ccu360_number: z.string().nullable(),
  ip_number: z.string(),
  summary: z.string(),
  generated_at: z.string(),
  last_updated_at: z.string().nullable(),
  observations: z.array(
    source.extend({
      label: z.string(),
      value: recordedValue,
      unit: z.string().nullable(),
      verification: z.array(z.string()),
      verification_conflict: z.boolean(),
    }),
  ),
  documentation: z.array(
    source.extend({
      section: z.string(),
      status: z.string(),
      kind: z.string(),
      values_omitted: z.boolean(),
      fields: z.array(
        z.object({
          label: z.string(),
          type: z.string(),
          value: recordedValue.nullable(),
        }),
      ),
    }),
  ),
  your_work: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      status: z.string(),
      due_at: z.string().nullable(),
      role_id: z.string(),
    }),
  ),
  has_more: z.object({
    observations: z.boolean(),
    documentation: z.boolean(),
    your_work: z.boolean(),
    consultations: z.boolean(),
  }),
});
export const assistantAnswer = z.object({
  answer: z.string(),
  intent: z.string().nullable().optional(),
  clarification_required: z.boolean().optional(),
  suggestions: z.array(z.string()).optional(),
  source_version: z.number().optional(),
  generated_at: z.string().optional(),
  data: z
    .union([
      z.array(
        z.union([
          patientBriefing.shape.observations.element,
          patientBriefing.shape.your_work.element,
        ]),
      ),
      z.object({
        observations: patientBriefing.shape.observations.optional(),
        measurements: patientBriefing.shape.observations.optional(),
        documentation: patientBriefing.shape.documentation.optional(),
        your_work: patientBriefing.shape.your_work.optional(),
      }),
    ])
    .optional()
    .catch(undefined),
});
export type AssistantAnswer = z.infer<typeof assistantAnswer>;
export type PatientBriefing = z.infer<typeof patientBriefing>;

export function questionRecords(data: AssistantAnswer["data"]) {
  if (Array.isArray(data))
    return {
      observations: data.filter(
        (row): row is PatientBriefing["observations"][number] => "label" in row,
      ),
      work: data.filter(
        (row): row is PatientBriefing["your_work"][number] => "title" in row,
      ),
      documentation: [] as PatientBriefing["documentation"],
    };
  return {
    observations: data?.observations ?? data?.measurements ?? [],
    documentation: data?.documentation ?? [],
    work: data?.your_work ?? [],
  };
}

export function factText(value: z.infer<typeof recordedValue>) {
  if (value.status !== "present")
    return `${value.status.replaceAll("_", " ")}${value.reason ? ` · ${value.reason}` : ""}`;
  if (typeof value.value === "boolean") return value.value ? "Yes" : "No";
  if (Array.isArray(value.value))
    return value.value.every((v) => typeof v !== "object")
      ? value.value.join(", ")
      : "Structured record · open documentation";
  if (value.value !== null && typeof value.value === "object")
    return "Structured record · open documentation";
  return String(value.value ?? "Not recorded");
}

// Current means latest observed time for each code, within this explicitly bounded window.
export function latestMeasurements(rows: PatientBriefing["observations"]) {
  const current = new Map<string, PatientBriefing["observations"][number]>();
  for (const row of [...rows].sort(
    (a, b) =>
      Date.parse(b.observed_at) - Date.parse(a.observed_at) ||
      Date.parse(b.recorded_at) - Date.parse(a.recorded_at),
  )) {
    const key = row.label.trim().toLowerCase();
    if (!current.has(key)) current.set(key, row);
  }
  return [...current.values()];
}
