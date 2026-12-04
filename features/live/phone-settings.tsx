"use client";
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { buttonClasses } from "@/lib/presentation";
import { Field, Notice, Panel, QueryState, stamp } from "./shared";

const contactSchema = z.object({
  phone_number: z.string().nullable(),
  verified_at: z.string().nullable(),
  version: z.number().int(),
  sms_available: z.boolean(),
  sms_unavailable_reason: z.string().nullable(),
});
const challengeSchema = z.object({
  challenge_id: z.string().uuid(),
  masked_number: z.string(),
  expires_at: z.string(),
  resend_after_seconds: z.number(),
  delivery_state: z.string(),
});

export function PhoneSettings() {
  const user = useIdentity().data!;
  const client = useQueryClient();
  const contact = useLiveQuery(user.id, "auth/phone", contactSchema);
  const [challenge, setChallenge] = useState<z.infer<
    typeof challengeSchema
  > | null>(null);
  const [removing, setRemoving] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const verifyForm = useRef<HTMLFormElement>(null);
  const removeForm = useRef<HTMLFormElement>(null);
  const refresh = () =>
    client.invalidateQueries({ queryKey: ["live", user.id] });
  const start = useMutation({
    gcTime: 0,
    retry: false,
    mutationFn: async () => {
      const data = new FormData(form.current!);
      const body = {
        phone_number: String(data.get("phone_number") || "").trim(),
        current_password: String(data.get("current_password") || ""),
        expected_version: contact.data!.version,
      };
      // Credentials never enter query/mutation variables, browser storage or a global store.
      (
        form.current!.elements.namedItem("current_password") as HTMLInputElement
      ).value = "";
      return apiRequest("/api/v1/auth/phone/challenges", challengeSchema, {
        method: "POST",
        body,
      });
    },
    onSuccess: (result) => {
      setChallenge(result);
      verify.reset();
    },
  });
  const verify = useMutation({
    gcTime: 0,
    retry: false,
    mutationFn: () => {
      const data = new FormData(verifyForm.current!);
      const body = {
        challenge_id: challenge!.challenge_id,
        code: String(data.get("code") || ""),
      };
      verifyForm.current!.reset();
      return apiRequest("/api/v1/auth/phone/verify", contactSchema, {
        method: "POST",
        body,
      });
    },
    onSuccess: async () => {
      setChallenge(null);
      start.reset();
      await refresh();
    },
  });
  const remove = useMutation({
    gcTime: 0,
    retry: false,
    mutationFn: () => {
      const data = new FormData(removeForm.current!);
      const body = {
        current_password: String(data.get("current_password") || ""),
        expected_version: contact.data!.version,
      };
      removeForm.current!.reset();
      return apiRequest("/api/v1/auth/phone", contactSchema, {
        method: "DELETE",
        body,
      });
    },
    onSuccess: async () => {
      setRemoving(false);
      setChallenge(null);
      await refresh();
    },
  });
  const pending = start.isPending || verify.isPending || remove.isPending;
  return (
    <Panel title="Verified phone" icon="shield">
      <QueryState query={contact} />
      {contact.data && (
        <>
          <div className="account-readonly-field">
            <span>SMS contact</span>
            <strong>{contact.data.phone_number || "No verified phone"}</strong>
            {contact.data.verified_at && (
              <small>Verified {stamp(contact.data.verified_at)}</small>
            )}
          </div>
          {!contact.data.sms_available && (
            <p className="account-card-note" role="status">
              SMS verification is awaiting messaging setup. Your email and
              account remain available.
            </p>
          )}
          {contact.data.sms_available && (
            <form
              ref={form}
              className="live-form"
              onSubmit={(event) => {
                event.preventDefault();
                start.mutate();
              }}
            >
              <fieldset disabled={pending}>
                <Notice error={start.error} formRef={form} />
                <Field
                  name="phone_number"
                  label={
                    contact.data.phone_number
                      ? "New phone number"
                      : "Phone number"
                  }
                  type="tel"
                  autoComplete="tel"
                  placeholder="+254712345678"
                  pattern="\+[1-9][0-9]{7,14}"
                  maxLength={16}
                />
                <Field
                  name="current_password"
                  label="Current password"
                  type="password"
                  autoComplete="current-password"
                  maxLength={128}
                />
                <button
                  className={buttonClasses.primary}
                  disabled={pending}
                  aria-busy={start.isPending}
                >
                  Send verification code
                </button>
              </fieldset>
            </form>
          )}
          {challenge && (
            <form
              ref={verifyForm}
              className="live-form"
              onSubmit={(event) => {
                event.preventDefault();
                verify.mutate();
              }}
            >
              <fieldset disabled={pending}>
                <p role="status">
                  Enter the SMS code for {challenge.masked_number}. Expires{" "}
                  {stamp(challenge.expires_at)}.
                </p>
                <Notice error={verify.error} formRef={verifyForm} />
                <Field
                  name="code"
                  label="Six-digit code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  minLength={6}
                  maxLength={6}
                />
                <button
                  className={buttonClasses.primary}
                  disabled={pending}
                  aria-busy={verify.isPending}
                >
                  Verify phone
                </button>
                <button
                  type="button"
                  className={buttonClasses.secondary}
                  onClick={() => {
                    setChallenge(null);
                    verify.reset();
                  }}
                >
                  Cancel
                </button>
              </fieldset>
            </form>
          )}
          {contact.data.verified_at && !removing && (
            <button
              type="button"
              className={buttonClasses.secondary}
              onClick={() => setRemoving(true)}
            >
              Remove phone
            </button>
          )}
          {removing && (
            <form
              ref={removeForm}
              className="live-form"
              onSubmit={(event) => {
                event.preventDefault();
                remove.mutate();
              }}
            >
              <fieldset disabled={pending}>
                <Notice error={remove.error} formRef={removeForm} />
                <Field
                  name="current_password"
                  label="Confirm current password"
                  type="password"
                  autoComplete="current-password"
                  maxLength={128}
                />
                <button className={buttonClasses.secondary} disabled={pending}>
                  Remove verified phone
                </button>
                <button
                  type="button"
                  className={buttonClasses.secondary}
                  onClick={() => setRemoving(false)}
                >
                  Keep phone
                </button>
              </fieldset>
            </form>
          )}
        </>
      )}
    </Panel>
  );
}
