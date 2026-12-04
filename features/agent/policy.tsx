"use client";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import {
  ActionForm,
  Panel,
  Field,
  QueryState,
  value,
} from "@/features/live/shared";
import { policy } from "./contracts";
export function AgentPolicy() {
  const user = useIdentity().data!;
  return <PolicyEditor key={`${user.id}:${user.organization_id}`} />;
}
function PolicyEditor() {
  const org = useIdentity().data!.organization_id!;
  const query = useLiveQuery(org, "agent/policy", policy);
  const definition = query.data?.policy?.definition;
  return (
    <section aria-label="Coordination assistant policy">
      <div>
        <Panel title="Assistant approvals & budgets" icon="shield">
          <QueryState query={query} />
          {query.data && (
            <ActionForm
              key={query.data.version}
              scope={org}
              path="agent/policy"
              method="PUT"
              label="Save approved assistant policy"
              body={(form) => ({
                expected_version: query.data!.version,
                enabled: form.has("enabled"),
                approved: form.has("approved"),
                reason: value(form, "reason"),
                definition: {
                  allow_model_metadata: form.has("model"),
                  allow_task_proposals: form.has("tasks"),
                  model_name: value(form, "model_name"),
                  vendor_review_reference: value(form, "vendor_review"),
                  daily_runs: Number(value(form, "daily_runs")),
                  daily_reserved_tokens: Number(value(form, "daily_tokens")),
                  max_run_tokens: Number(value(form, "run_tokens")),
                  token_cost_ceiling_micro_usd: Number(
                    value(form, "token_cost"),
                  ),
                  daily_cost_budget_micro_usd: Math.round(
                    Number(value(form, "daily_cost")) * 1000000,
                  ),
                  evidence_ttl_seconds: Number(value(form, "freshness")),
                },
              })}
            >
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  name="enabled"
                  defaultChecked={query.data.enabled}
                />
                Enable coordination reviews for this facility
              </label>
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  name="tasks"
                  defaultChecked={definition?.allow_task_proposals ?? false}
                />
                Allow task proposals that require employee approval
              </label>
              <div className="grid grid-cols-2 gap-4">
                <Field
                  name="daily_runs"
                  label="Daily review limit"
                  type="number"
                  min={1}
                  max={1000}
                  defaultValue={String(definition?.daily_runs ?? 20)}
                />
                <Field
                  name="daily_tokens"
                  label="Daily token reservation limit"
                  type="number"
                  min={1000}
                  max={1000000}
                  defaultValue={String(
                    definition?.daily_reserved_tokens ?? 160000,
                  )}
                />
                <Field
                  name="run_tokens"
                  label="Maximum tokens per review"
                  type="number"
                  min={512}
                  max={8000}
                  defaultValue={String(definition?.max_run_tokens ?? 8000)}
                />
                <Field
                  name="freshness"
                  label="Snapshot validity (seconds)"
                  type="number"
                  min={30}
                  max={300}
                  defaultValue={String(definition?.evidence_ttl_seconds ?? 300)}
                />
                <Field
                  name="daily_cost"
                  label="Daily reserved budget (USD)"
                  type="number"
                  min={0.001}
                  max={100}
                  step="0.001"
                  defaultValue={String(
                    (definition?.daily_cost_budget_micro_usd ?? 1000000) /
                      1000000,
                  )}
                />
                <Field
                  name="token_cost"
                  label="Approved price ceiling (USD / million tokens)"
                  type="number"
                  min={1}
                  max={1000}
                  defaultValue={String(
                    definition?.token_cost_ceiling_micro_usd ?? 4,
                  )}
                />
              </div>
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  name="model"
                  defaultChecked={definition?.allow_model_metadata ?? false}
                />
                Permit approved coordination metadata to use the configured
                model
              </label>
              <Field
                name="model_name"
                label="Approved model name"
                required={false}
                maxLength={80}
                defaultValue={definition?.model_name ?? ""}
              />
              <Field
                name="vendor_review"
                label="Vendor / metadata egress approval reference"
                required={false}
                maxLength={160}
                defaultValue={definition?.vendor_review_reference ?? ""}
              />
              <label className="flex gap-2">
                <input type="checkbox" name="approved" required />I approve
                these operational limits and permitted actions.
              </label>
              <Field
                name="reason"
                label="Approval reason"
                minLength={10}
                maxLength={500}
              />
            </ActionForm>
          )}
        </Panel>
      </div>
    </section>
  );
}
