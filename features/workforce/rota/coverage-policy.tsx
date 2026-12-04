"use client";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { apiRequest } from "@/lib/api/client";
import { buttonClasses } from "@/lib/presentation";
import { teamRole } from "@/features/live/journey-contract";
import {
  ActionForm,
  Field,
  Notice,
  Panel,
  QueryState,
  stamp,
  value,
} from "@/features/live/shared";
import { ChoiceLoader, useChoices } from "@/features/live/choices";
import { resolveSchema } from "./contract";
export function CoveragePanel() {
  const org = useIdentity().data!.organization_id!;
  const roles = useChoices(org, "workforce/roles", teamRole);
  const all =
    roles.data?.pages.flatMap((p) => p.items).filter((r) => r.active) ?? [];
  const [selected, setSelected] = useState("");
  const [specialty, setSpecialty] = useState("");
  const query = useMutation({
    mutationFn: () => {
      const role = all.find((r) => r.id === selected);
      return apiRequest("/api/v1/workforce/rota/resolve", resolveSchema, {
        method: "POST",
        body: {
          role_id: selected,
          department_id: role?.department_id,
          specialty,
        },
      });
    },
  });
  return (
    <Panel title="Current coverage" icon="shield">
      <form
        className="live-form"
        onSubmit={(e) => {
          e.preventDefault();
          query.mutate();
        }}
      >
        <label className="live-field">
          Care-team role
          <select
            required
            value={selected}
            onChange={(e) => {
              setSelected(e.target.value);
              query.reset();
            }}
          >
            <option value="">Select role</option>
            {all.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <ChoiceLoader query={roles} />
        <label className="live-field">
          Specialty code (optional)
          <input
            value={specialty}
            maxLength={40}
            onChange={(e) => {
              setSpecialty(e.target.value.toUpperCase());
              query.reset();
            }}
          />
        </label>
        <button className={buttonClasses.secondary} disabled={query.isPending}>
          Check coverage
        </button>
        <Notice error={query.error} />
      </form>
      {query.data && (
        <div role="status" className="mt-4 space-y-2">
          <strong>{query.data.state.replaceAll("_", " ")}</strong>
          {query.data.reason && <p>{query.data.reason.replaceAll("_", " ")}</p>}
          {query.data.candidates.map((p) => (
            <p key={p.membership_id}>
              {p.display_name} · until {stamp(p.ends_at)}
            </p>
          ))}
        </div>
      )}
    </Panel>
  );
}

export function NotificationPolicyPanel() {
  const org = useIdentity().data!.organization_id!;
  const policy = useLiveQuery(
    org,
    "messaging/policy",
    z.object({
      enabled: z.boolean(),
      dual_occasions: z.array(z.string()),
      version: z.number(),
      timezone: z.string(),
      quiet_start: z.string(),
      quiet_end: z.string(),
      global_enabled: z.boolean(),
      sms_available: z.boolean(),
      email_available: z.boolean(),
    }),
  );
  return (
    <Panel title="Operational notifications" icon="connect">
      <QueryState query={policy} />
      {policy.data && !policy.data.global_enabled && (
        <p className="account-card-note">
          Delivery is awaiting platform activation. Facility preferences can be
          prepared now.
        </p>
      )}
      {policy.data && (
        <ActionForm
          key={policy.data.version}
          scope={org}
          path="messaging/policy"
          method="PUT"
          label="Save delivery policy"
          body={(data) => ({
            expected_version: policy.data!.version,
            enabled: data.has("enabled"),
            timezone: value(data, "timezone"),
            quiet_start: value(data, "quiet_start"),
            quiet_end: value(data, "quiet_end"),
            dual_occasions: data.getAll("occasion"),
            reason: value(data, "reason"),
          })}
        >
          <label className="flex gap-2">
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={policy.data.enabled}
            />
            Enable work-item email notifications
          </label>
          <label className="flex gap-2">
            <input
              type="checkbox"
              name="occasion"
              value="handover_requested"
              defaultChecked={policy.data.dual_occasions.includes(
                "handover_requested",
              )}
            />
            Also send SMS for handover requests
          </label>
          {[['lab_result_ready','finalized result reviews'],['workflow_reminder','result-review reminders']].map(([code,label])=><label className="flex gap-2" key={code}><input type="checkbox" name="occasion" value={code} defaultChecked={policy.data!.dual_occasions.includes(code)}/>Also send SMS for {label}</label>)}
          <label className="flex gap-2">
            <input
              type="checkbox"
              name="occasion"
              value="consultation_requested"
              defaultChecked={policy.data.dual_occasions.includes(
                "consultation_requested",
              )}
            />
            Also send SMS for consultation requests
          </label>
          <label className="flex gap-2">
            <input
              type="checkbox"
              name="occasion"
              value="consultation_updated"
              defaultChecked={policy.data.dual_occasions.includes(
                "consultation_updated",
              )}
            />
            Also send SMS for consultation updates
          </label>
          <Field
            name="timezone"
            label="Notification timezone"
            defaultValue={policy.data.timezone}
          />
          <Field
            name="quiet_start"
            label="Quiet hours start"
            type="time"
            defaultValue={policy.data.quiet_start}
          />
          <Field
            name="quiet_end"
            label="Quiet hours end"
            type="time"
            defaultValue={policy.data.quiet_end}
          />
          <p className="account-card-note">
            Email and SMS share the same message. SMS requires a verified phone
            and configured provider.
          </p>
          <Field
            name="reason"
            label="Policy change reason"
            minLength={10}
            maxLength={500}
          />
        </ActionForm>
      )}
    </Panel>
  );
}
