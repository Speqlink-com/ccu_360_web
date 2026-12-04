"use client";
import { z } from "zod";
import { useIdentity, useLiveQuery } from "./queries";
import { ActionForm, Panel, QueryState } from "@/features/live/shared";
const schema = z.object({
  email_enabled: z.boolean(),
  sms_enabled: z.boolean(),
  version: z.number(),
  sms_eligible: z.boolean(),
});
export function NotificationSettings() {
  const user = useIdentity().data!;
  const preferences = useLiveQuery(
    user.organization_id,
    "auth/notification-preferences",
    schema,
    !!user.organization_id,
  );
  if (!user.organization_id) return null;
  return (
    <section className="account-section">
      <Panel title="Work notifications" icon="connect">
        <QueryState query={preferences} />
        {preferences.data && (
          <ActionForm
            key={`${user.organization_id}:${preferences.data.version}`}
            scope={user.organization_id}
            path="auth/notification-preferences"
            method="PUT"
            label="Save notification choices"
            body={(form) => ({
              expected_version: preferences.data!.version,
              email_enabled: form.has("email"),
              sms_enabled: form.has("sms"),
              acknowledge_sms: form.has("sms"),
            })}
          >
            <label className="flex gap-3">
              <input
                type="checkbox"
                name="email"
                defaultChecked={preferences.data.email_enabled}
              />
              Email operational work notices for this facility
            </label>
            <label className="flex gap-3">
              <input
                type="checkbox"
                name="sms"
                defaultChecked={preferences.data.sms_enabled}
                disabled={!preferences.data.sms_eligible}
              />
              I agree to receive operational SMS for this facility
            </label>
            {!preferences.data.sms_eligible && (
              <p>Verify your phone to enable SMS notices.</p>
            )}
            <p className="account-card-note">
              Your facility selects which occasions use both channels. Security
              and sign-in emails remain available.
            </p>
          </ActionForm>
        )}
      </Panel>
    </section>
  );
}
