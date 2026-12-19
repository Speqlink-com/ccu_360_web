"use client";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { z } from "zod";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import {
  ActionForm,
  Field,
  Panel,
  QueryState,
  Status,
  Pager,
  Notice,
  stamp,
  value,
} from "@/features/live/shared";
import { SideDrawer } from "@/components/ui/side-drawer";
import { apiRequest, ApiError } from "@/lib/api/client";
import { buttonClasses } from "@/lib/presentation";
import * as c from "./contracts";
export function OutputReports({ encounterId }: { encounterId: string }) {
  const user = useIdentity().data!;
  return (
    <Workspace
      key={`${user.id}:${user.organization_id}:${encounterId}`}
      encounterId={encounterId}
    />
  );
}
function Workspace({ encounterId }: { encounterId: string }) {
  const org = useIdentity().data!.organization_id!;
  const [selected, setSelected] = useState<string | null>(null),
    [offset, setOffset] = useState(0),
    [clientId, setClientId] = useState(() => crypto.randomUUID());
  const caps = useLiveQuery(org, "output360/capabilities", c.capabilities);
  const active = !!(
    caps.data?.enabled &&
    caps.data.worker_enabled &&
    caps.data.storage_configured &&
    caps.data.retention_configured
  );
  const choices = useLiveQuery(
    org,
    `output360/options/${encounterId}`,
    c.options,
    active,
  );
  const templates = useLiveQuery(
    org,
    "output360/templates?limit=100",
    c.templateList,
    active,
  );
  const reports = useLiveQuery(
    org,
    `output360/reports?encounter_id=${encounterId}&offset=${offset}&limit=9`,
    c.reportList,
    !!caps.data?.enabled,
    10000,
  );
  const latest =
    templates.data?.items.filter(
      (t, i, all) => all.findIndex((x) => x.code === t.code) === i,
    ) ?? [];
  const [initialWindow] = useState(() => ({
    start: new Date(Date.now() - 86400000),
    end: new Date(),
  }));
  const localTime = (date: Date) =>
    new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  return (
    <Panel title="Patient reports" icon="outputs">
      <QueryState query={caps} />
      {caps.data && !active && (
        <p>Report generation is awaiting secure storage and retention setup.</p>
      )}
      {active && (
        <>
          <QueryState query={choices} />
          <QueryState query={templates} />
          {choices.data && latest.length > 0 && (
            <details className="rounded-xl border border-border p-4 mb-5">
              <summary className="font-semibold cursor-pointer">
                Prepare a report
              </summary>
              <div className="mt-4">
                <ActionForm
                  scope={org}
                  path="output360/reports"
                  label="Prepare draft"
                  reset={false}
                  body={(form) => ({
                    encounter_id: encounterId,
                    template_id: value(form, "template_id"),
                    role_id: value(form, "role_id"),
                    client_id: clientId,
                    supersedes_id: value(form, "supersedes_id") || null,
                    expected_encounter_version: choices.data!.source_version,
                    window_start: new Date(value(form, "start")).toISOString(),
                    window_end: new Date(value(form, "end")).toISOString(),
                  })}
                  onSuccess={(result) => {
                    setSelected(c.report.parse(result).id);
                    setClientId(crypto.randomUUID());
                  }}
                >
                  <Field name="template_id" label="Published report template">
                    <option value="">Choose a report</option>
                    {latest.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} · v{t.revision}
                      </option>
                    ))}
                  </Field>
                  <Field name="role_id" label="My care team">
                    <option value="">Choose your team</option>
                    {choices.data.roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </Field>
                  <Field
                    name="supersedes_id"
                    label="Report revision"
                    required={false}
                  >
                    <option value="">New report</option>
                    {reports.data?.items.map(({ report }) => (
                      <option key={report.id} value={report.id}>
                        Revise report from {stamp(report.created_at)}
                      </option>
                    ))}
                  </Field>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Field
                      name="start"
                      label="From"
                      type="datetime-local"
                      defaultValue={localTime(initialWindow.start)}
                    />
                    <Field
                      name="end"
                      label="To"
                      type="datetime-local"
                      defaultValue={localTime(initialWindow.end)}
                    />
                  </div>
                </ActionForm>
              </div>
            </details>
          )}
          {templates.data && !latest.length && (
            <p>
              Your administrator can publish a report template in Departments &
              care teams.
            </p>
          )}
        </>
      )}
      {caps.data?.enabled && (
        <>
          <QueryState query={reports} />
          <div className="max-h-[400px] overflow-auto space-y-3">
            {reports.data?.items.slice(0, 8).map(({ report, state }) => (
              <article
                key={report.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border p-4 shadow-sm"
              >
                <div>
                  <strong>Journey report</strong>
                  <p>
                    {stamp(report.created_at)} · source v{report.source_version}
                  </p>
                </div>
                <Status value={state.state} />
                <button
                  className={buttonClasses.secondary}
                  onClick={() => setSelected(report.id)}
                >
                  Open report
                </button>
              </article>
            ))}
          </div>
          <Pager
            offset={offset}
            count={reports.data?.items.length ?? 0}
            size={8}
            change={setOffset}
          />
        </>
      )}
      {selected && <Review id={selected} close={() => setSelected(null)} />}
    </Panel>
  );
}
function Review({ id, close }: { id: string; close: () => void }) {
  const org = useIdentity().data!.organization_id!;
  const query = useLiveQuery(
    org,
    `output360/reports/${id}`,
    c.detail,
    true,
    5000,
  );
  const download = useMutation({
    mutationFn: async (artifactId: string) => {
      const ticket = await apiRequest(
        `/api/v1/output360/reports/${id}/tickets`,
        z.object({ token: z.string() }),
        { method: "POST", body: { artifact_id: artifactId } },
      );
      const response = await fetch(`/api/v1/output360/reports/${id}/download`, {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ticket),
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok)
        throw new ApiError(
          response.status,
          "The document could not be downloaded. Request a new download.",
        );
      if (!response.headers.get("content-type")?.includes("application/pdf"))
        throw new Error("Unexpected document response");
      const url = URL.createObjectURL(await response.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `ccu360-${id}.pdf`;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
  });
  const data = query.data,
    draft = data?.artifacts.find((a) => a.phase === "draft");
  return (
    <SideDrawer
      title={data?.snapshot.template.title ?? "Journey report"}
      eyebrow="PATIENT REPORT"
      closeLabel="Close report"
      onClose={close}
    >
      <QueryState query={query} />
      {data && (
        <>
          <div className="flex items-center justify-between gap-4 mb-5">
            <Status value={data.state.state} />
            <span>Source v{data.report.source_version}</span>
          </div>
          {data.stale && (
            <p className="text-amber-800">
              Source records have changed. Prepare a new draft before
              finalizing.
            </p>
          )}
          {data.snapshot.findings.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 mb-5">
              {data.snapshot.findings.map((f) => (
                <p key={f}>{c.findings[f] ?? "Review the source records."}</p>
              ))}
            </div>
          )}
          <Notice error={download.error} />
          <div className="flex flex-wrap gap-3 mb-5">
            {data.artifacts.map((a) => (
              <button
                key={a.id}
                disabled={download.isPending}
                className={buttonClasses.secondary}
                onClick={() => download.mutate(a.id)}
              >
                Download {a.phase} PDF
              </button>
            ))}
          </div>
          {data.can_attest &&
            !data.stale &&
            !data.snapshot.findings.length &&
            draft &&
            ["draft", "reviewed"].includes(data.state.state) && (
              <ActionForm
                key={data.state.version}
                scope={org}
                path={`output360/reports/${id}/decisions`}
                label={
                  data.state.state === "draft"
                    ? "Record reviewed"
                    : "Attest compilation"
                }
                body={(form) => ({
                  expected_version: data.state.version,
                  action: data.state.state === "draft" ? "review" : "attest",
                  artifact_hash: draft.pdf_hash,
                  confirmed: true,
                  password: value(form, "password"),
                })}
              >
                <p>Confirm the PDF accurately compiles its cited sources.</p>
                {data.state.state === "reviewed" && (
                  <Field
                    name="password"
                    label="Confirm your password"
                    type="password"
                  />
                )}
              </ActionForm>
            )}
          {["queued", "running", "draft", "reviewed"].includes(
            data.state.state,
          ) && (
            <ActionForm
              scope={org}
              path={`output360/reports/${id}/decisions`}
              label={
                ["queued", "running"].includes(data.state.state)
                  ? "Cancel draft"
                  : "Reject draft"
              }
              body={() => ({
                expected_version: data.state.version,
                action: ["queued", "running"].includes(data.state.state)
                  ? "cancel"
                  : "reject",
                confirmed: true,
              })}
            >
              <span />
            </ActionForm>
          )}
          <details className="mt-6">
            <summary className="font-semibold cursor-pointer">
              Source documentation
            </summary>
            <div className="max-h-[350px] overflow-auto space-y-4 mt-4">
              {data.snapshot.entries.map((e) => (
                <article
                  className="rounded-xl border border-border p-4"
                  key={e.id}
                >
                  <strong>{e.author.display_name}</strong>
                  <p>
                    {e.author.profession} · {e.status} · {stamp(e.recorded_at)}
                  </p>
                  <p className="text-xs break-all">Source {e.id}</p>
                </article>
              ))}
              {data.snapshot.tasks.map((t) => (
                <p key={t.id}>
                  {t.title} · {t.status}
                </p>
              ))}
            </div>
          </details>
          <details className="mt-5">
            <summary className="font-semibold cursor-pointer">
              Verified report history
            </summary>
            <ol className="max-h-[250px] overflow-auto mt-3 space-y-3">
              {data.history.map((h, i) => (
                <li key={i}>
                  {h.action.replaceAll("_", " ")} ·{" "}
                  {h.actor.display_name ?? "Document service"}
                  <p>{stamp(h.at)}</p>
                </li>
              ))}
            </ol>
          </details>
          <p className="mt-5 text-sm">
            Retained until {stamp(data.report.retain_until)}
          </p>
        </>
      )}
    </SideDrawer>
  );
}
