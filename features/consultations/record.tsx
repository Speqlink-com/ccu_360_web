"use client";
import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { apiRequest } from "@/lib/api/client";
import { buttonClasses } from "@/lib/presentation";
import { SideDrawer } from "@/components/ui/side-drawer";
import {
  ActionForm,
  Field,
  Notice,
  QueryState,
  Status,
  stamp,
  value,
  Pager,
} from "@/features/live/shared";
import { consultation, detail, directory } from "./contract";
import type { z } from "zod";

export function NewConsultation({
  encounterId,
  close,
  open,
}: {
  encounterId: string;
  close: () => void;
  open: (id: string) => void;
}) {
  const org = useIdentity().data!.organization_id!;
  const [clientId] = useState(() => crypto.randomUUID());
  const teams = useLiveQuery(
    org,
    `connect360/directory/${encounterId}`,
    directory,
  );
  return (
    <SideDrawer
      title="Request consultation"
      subtitle="Human clinical order"
      eyebrow="CONNECT 360"
      closeLabel="Close consultation draft"
      onClose={close}
    >
      <QueryState query={teams} />
      {teams.data && (
        <ActionForm
          scope={org}
          path="connect360/consultations"
          label="Save consultation draft"
          successMessage="Draft saved. Review and submit the clinical request."
          body={(data) => ({
            client_id: clientId,
            encounter_id: encounterId,
            requesting_role_id: value(data, "requesting_role_id"),
            target_role_id: value(data, "target_role_id"),
            specialty: value(data, "specialty"),
            question: value(data, "question"),
          })}
          onSuccess={(result) => {
            const row = consultation.parse(result);
            close();
            open(row.id);
          }}
        >
          <Field name="requesting_role_id" label="Your clinical team">
            <option value="">Select your team</option>
            {teams.data.my_roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Field>
          <Field name="target_role_id" label="Receiving service">
            <option value="">Select linked care team</option>
            {teams.data.items.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </Field>
          <Field
            name="specialty"
            label="Specialty code"
            required={false}
            maxLength={40}
          />
          <Field
            name="question"
            label="Clinical question"
            type="textarea"
            minLength={10}
            maxLength={4000}
          />
        </ActionForm>
      )}
    </SideDrawer>
  );
}
export function ConsultationEditor({
  id,
  close,
}: {
  id: string;
  close: () => void;
}) {
  const org = useIdentity().data!.organization_id!;
  const [historyOffset, setHistoryOffset] = useState(0);
  const query = useLiveQuery(
    org,
    `connect360/consultations/${id}?history_offset=${historyOffset}&history_limit=50`,
    detail,
    true,
    15_000,
  );
  return (
    <SideDrawer
      title="Consultation"
      subtitle="Shared patient journey"
      eyebrow="CONNECT 360"
      closeLabel="Close consultation"
      onClose={close}
    >
      <QueryState query={query} />
      {query.data && (
        <Record
          key={query.data.consultation.version}
          data={query.data}
          historyOffset={historyOffset}
          setHistoryOffset={setHistoryOffset}
        />
      )}
    </SideDrawer>
  );
}
function Record({
  data,
  historyOffset,
  setHistoryOffset,
}: {
  data: z.infer<typeof detail>;
  historyOffset: number;
  setHistoryOffset: (offset: number) => void;
}) {
  const org = useIdentity().data!.organization_id!;
  const row = data.consultation,
    permissions = data.permissions;
  const [action, setAction] = useState("");
  const [clientId] = useState(() => crypto.randomUUID());
  const [editId] = useState(() => crypto.randomUUID());
  const [taskId] = useState(() => crypto.randomUUID());
  const client = useQueryClient();
  const moves = useMutation({
    mutationFn: (payload: unknown) =>
      apiRequest(
        `/api/v1/connect360/consultations/${row.id}/transitions`,
        consultation,
        { method: "POST", body: payload },
      ),
    onSettled: () => client.invalidateQueries({ queryKey: ["live", org] }),
  });
  const options: string[] = [];
  if (permissions.requester && row.status === "draft") options.push("submit");
  if (permissions.receiving) {
    if (row.status === "requested") options.push("acknowledge");
    if (row.status === "acknowledged") options.push("accept");
    if (row.status === "accepted") options.push("start_review", "eta");
    if (row.status === "reviewing") options.push("recommend", "eta");
    if (row.status === "recommended") options.push("complete");
    if (["requested", "acknowledged", "accepted"].includes(row.status))
      options.push("decline");
  }
  if (
    permissions.manage &&
    [
      "requested",
      "acknowledged",
      "accepted",
      "reviewing",
      "recommended",
      "declined",
    ].includes(row.status)
  )
    options.push("reassign");
  if (
    permissions.requester &&
    !["cancelled", "completed", "declined"].includes(row.status)
  )
    options.push("cancel");
  return (
    <div className="space-y-5">
      <div className="flex justify-between items-center gap-3">
        <Status value={row.status} />
        <span>Revision {row.version}</span>
      </div>
      <Link
        href={`/dashboard/patients/${row.encounter_id}`}
        className="text-teal-dark underline"
      >
        Open patient ledger
      </Link>
      <section className="rounded-xl border border-border p-4">
        <h3 className="font-semibold">Clinical question</h3>
        <p className="whitespace-pre-wrap">{row.question}</p>
      </section>
      {row.status === "draft" && permissions.requester && (
        <details>
          <summary className="cursor-pointer font-semibold">
            Edit draft question
          </summary>
          <ActionForm
            scope={org}
            path={`connect360/consultations/${row.id}`}
            method="PUT"
            label="Save draft revision"
            body={(form) => ({
              client_id: editId,
              expected_version: row.version,
              question: value(form, "question"),
            })}
          >
            <Field
              name="question"
              label="Clinical question"
              type="textarea"
              minLength={10}
              maxLength={4000}
              defaultValue={row.question}
            />
          </ActionForm>
        </details>
      )}
      <section className="rounded-xl border border-border p-4 space-y-2">
        <h3 className="font-semibold">Current team coverage</h3>
        <Status value={data.coverage.state} />
        {data.coverage.candidates.map((person) => (
          <p key={person.membership_id}>
            {person.display_name} · until {stamp(person.ends_at)}
          </p>
        ))}
        {!data.coverage.candidates.length && (
          <p>
            No eligible receiving employee is on current duty. The request
            remains in the team worklist.
          </p>
        )}
      </section>
      {!!options.length && (
        <form
          className="live-form"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            moves.mutate({
              client_id: clientId,
              expected_version: row.version,
              action,
              ...(value(form, "note") ? { note: value(form, "note") } : {}),
              ...(["accept", "eta"].includes(action)
                ? { eta: new Date(value(form, "eta")).toISOString() }
                : {}),
              ...(["submit", "reassign"].includes(action) &&
              value(form, "recipient_id")
                ? { recipient_id: value(form, "recipient_id") }
                : {}),
              ...(action === "complete"
                ? { no_action_required: form.has("no_action_required") }
                : {}),
            });
          }}
        >
          <fieldset disabled={moves.isPending}>
            <Notice error={moves.error} />
            <label className="live-field">
              Next action
              <select
                value={action}
                required
                onChange={(e) => {
                  setAction(e.target.value);
                  moves.reset();
                }}
              >
                <option value="">Choose action</option>
                {options.map((option) => (
                  <option key={option} value={option}>
                    {option.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            {["submit", "reassign"].includes(action) && (
              <Field
                name="recipient_id"
                label="Receiving employee"
                required={action === "reassign"}
              >
                <option value="">
                  Role-owned queue / sole eligible employee
                </option>
                {data.coverage.candidates.map((p) => (
                  <option key={p.membership_id} value={p.membership_id}>
                    {p.display_name}
                  </option>
                ))}
              </Field>
            )}
            {["accept", "eta"].includes(action) && (
              <Field
                name="eta"
                label="Review ETA (your timezone)"
                type="datetime-local"
              />
            )}
            {action && (
              <Field
                name="note"
                label={
                  action === "recommend"
                    ? "Professional recommendation"
                    : "Reason or update"
                }
                type="textarea"
                required={[
                  "recommend",
                  "decline",
                  "cancel",
                  "complete",
                  "reassign",
                ].includes(action)}
                minLength={
                  [
                    "recommend",
                    "decline",
                    "cancel",
                    "complete",
                    "reassign",
                  ].includes(action)
                    ? 10
                    : undefined
                }
                maxLength={4000}
              />
            )}
            {action === "complete" && !data.actions.length && (
              <label className="flex gap-2">
                <input type="checkbox" name="no_action_required" required />
                No further action is required; my note records the rationale.
              </label>
            )}
            <button
              className={buttonClasses.primary}
              disabled={!action || moves.isPending}
            >
              Record consultation step
            </button>
          </fieldset>
        </form>
      )}
      {row.status === "recommended" && permissions.create_actions && (
        <section>
          <h3 className="font-semibold">Add agreed action</h3>
          <CreateAction
            id={row.id}
            version={row.version}
            clientId={taskId}
            encounterId={row.encounter_id}
          />
        </section>
      )}
      {!!data.actions.length && (
        <section className="space-y-3">
          <h3 className="font-semibold">Linked actions</h3>
          {data.actions.map((task) => (
            <div key={task.id} className="rounded-lg border border-border p-3">
              <strong>{task.title}</strong>
              <Status value={task.status} />
              {task.due_at && <p>Due {stamp(task.due_at)}</p>}
              {task.can_complete && (
                <ActionForm
                  scope={org}
                  path={`journey/encounters/${row.encounter_id}/tasks/${task.id}/transitions`}
                  label="Complete team action"
                  body={(form) => ({
                    expected_version: data.encounter_version,
                    status: "completed",
                    reason: value(form, "reason"),
                  })}
                >
                  <Field
                    name="reason"
                    label="Action completion evidence"
                    minLength={10}
                    maxLength={500}
                  />
                </ActionForm>
              )}
            </div>
          ))}
        </section>
      )}
      <section className="space-y-3">
        <h3 className="font-semibold">Professional history</h3>
        <div className="max-h-96 overflow-auto space-y-3">
          {data.history.map((event) => (
            <article
              key={event.id}
              className="border-l-2 border-teal-dark pl-4"
            >
              <strong>
                {event.action.replaceAll("_", " ")} · v{event.version}
              </strong>
              <small className="block">
                {event.content.actor_snapshot?.display_name} ·{" "}
                {event.content.actor_snapshot?.profession} ·{" "}
                {stamp(event.recorded_at)}
              </small>
              {event.content.note && (
                <p className="whitespace-pre-wrap">{event.content.note}</p>
              )}
            </article>
          ))}
        </div>
        <Pager
          offset={historyOffset}
          count={data.history.length}
          size={50}
          hasMore={data.history_has_more}
          change={setHistoryOffset}
        />
      </section>
    </div>
  );
}
function CreateAction({
  id,
  version,
  clientId,
  encounterId,
}: {
  id: string;
  version: number;
  clientId: string;
  encounterId: string;
}) {
  const org = useIdentity().data!.organization_id!;
  const teams = useLiveQuery(
    org,
    `connect360/directory/${encounterId}`,
    directory,
  );
  return (
    <ActionForm
      scope={org}
      path={`connect360/consultations/${id}/actions`}
      label="Create linked action"
      body={(form) => ({
        client_id: clientId,
        expected_version: version,
        owner_role_id: value(form, "owner_role_id"),
        title: value(form, "title"),
        due_at: value(form, "due_at")
          ? new Date(value(form, "due_at")).toISOString()
          : null,
      })}
    >
      <QueryState query={teams} />
      <Field name="owner_role_id" label="Action owner team">
        <option value="">Choose team</option>
        {teams.data?.items.map((team) => (
          <option key={team.id} value={team.id}>
            {team.name}
          </option>
        ))}
      </Field>
      <Field name="title" label="Agreed action" minLength={3} maxLength={300} />
      <Field
        name="due_at"
        label="Due at"
        type="datetime-local"
        required={false}
      />
    </ActionForm>
  );
}
