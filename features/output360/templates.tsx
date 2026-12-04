"use client";
import { z } from "zod";
import { useState } from "react";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import {
  ActionForm,
  Panel,
  Field,
  QueryState,
  Pager,
  stamp,
  value,
} from "@/features/live/shared";
import { kinds, templateList } from "./contracts";
export function OutputTemplates() {
  const user = useIdentity().data!;
  return <Templates key={`${user.id}:${user.organization_id}`} />;
}
function Templates() {
  const org = useIdentity().data!.organization_id!;
  const query = useLiveQuery(
    org,
    "output360/templates?limit=100",
    templateList,
  );
  return (
    <Panel title="Output360 templates" icon="outputs">
      <QueryState query={query} />
      <div className="max-h-[280px] overflow-auto space-y-3 mb-5" tabIndex={0} role="region" aria-label="Published report templates">
        {query.data && !query.data.items.length && (
          <p className="operations-empty">No report templates published yet.</p>
        )}
        {query.data?.items.map((t) => (
          <article
            key={t.id}
            className="rounded-xl border border-border p-4 shadow-sm"
          >
            <strong>{t.title}</strong>
            <p>
              {kinds[t.kind as keyof typeof kinds] ?? t.kind} · v{t.revision} ·{" "}
              {t.code}
            </p>
          </article>
        ))}
      </div>
      <details>
        <summary className="font-semibold cursor-pointer">
          Publish a report template
        </summary>
        <div className="mt-5">
          <ActionForm
            scope={org}
            path="output360/templates"
            label="Publish template"
            body={(form) => {
              const code = value(form, "code");
              return {
                code,
                expected_revision: Math.max(
                  0,
                  ...(query.data?.items
                    .filter((t) => t.code === code)
                    .map((t) => t.revision) ?? []),
                ),
                kind: value(form, "kind"),
                title: value(form, "title"),
                footer: value(form, "footer"),
                approved: true,
              };
            }}
          >
            <Field
              name="code"
              label="Template code"
              pattern="[a-z][a-z0-9_-]{1,39}"
              placeholder="daily-journey"
            />
            <Field name="kind" label="Report content">
              <option value="">Choose a report type</option>
              {Object.entries(kinds).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </Field>
            <Field
              name="title"
              label="Report title"
              minLength={3}
              maxLength={140}
            />
            <Field
              name="footer"
              label="Document footer"
              maxLength={240}
              defaultValue="Confidential clinical record - authorized care team only"
            />
            <p className="text-sm">
              Uses the journey’s pinned facility brand. Publishing creates an
              immutable revision.
            </p>
          </ActionForm>
        </div>
      </details>
    </Panel>
  );
}

export function OutputRetention() {
  const user = useIdentity().data!;
  return <Retention key={`${user.id}:${user.organization_id}`} />;
}

const retentionSchema = z.object({
  items: z.array(
    z.object({
      id: z.string(),
      retain_until: z.string(),
      retention_reference: z.string(),
      state: z.string(),
      legal_hold: z.boolean(),
      version: z.number(),
    }),
  ),
});
function Retention() {
  const org = useIdentity().data!.organization_id!;
  const [offset, setOffset] = useState(0);
  const query = useLiveQuery(
    org,
    `output360/retention?offset=${offset}&limit=9`,
    retentionSchema,
  );
  return (
    <Panel title="Report retention" icon="shield">
      <QueryState query={query} />
      <div className="max-h-[360px] overflow-auto space-y-3" tabIndex={0} role="region" aria-label="Report retention records">
        {query.data && !query.data.items.length && (
          <p className="operations-empty">No generated reports to manage.</p>
        )}
        {query.data?.items.slice(0, 8).map((r) => (
          <details
            className="rounded-xl border border-border p-4 shadow-sm"
            key={r.id}
          >
            <summary className="cursor-pointer">
              {r.legal_hold ? "Preservation hold" : "Standard retention"} ·{" "}
              {stamp(r.retain_until)} · {r.state}
            </summary>
            <p className="mt-3 text-xs break-all">
              Report {r.id} · {r.retention_reference}
            </p>
            {!["purging", "purged"].includes(r.state) && (
              <ActionForm
                scope={org}
                path={`output360/reports/${r.id}/decisions`}
                label={r.legal_hold ? "Release hold" : "Apply hold"}
                body={(form) => ({
                  expected_version: r.version,
                  action: r.legal_hold ? "release_hold" : "hold",
                  confirmed: true,
                  reason: value(form, "reason"),
                })}
              >
                <Field
                  name="reason"
                  label="Reason"
                  minLength={10}
                  maxLength={500}
                />
              </ActionForm>
            )}
          </details>
        ))}
      </div>
      <Pager
        offset={offset}
        count={query.data?.items.length ?? 0}
        size={8}
        change={setOffset}
      />
    </Panel>
  );
}
