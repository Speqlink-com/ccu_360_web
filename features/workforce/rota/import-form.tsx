"use client";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useIdentity } from "@/features/identity/queries";
import { apiRequest } from "@/lib/api/client";
import { buttonClasses } from "@/lib/presentation";
import { Notice } from "@/features/live/shared";
import { draftSchema, previewSchema } from "./contract";
export function ImportForm({
  draft,
  enabled,
  onApplied,
}: {
  draft: z.infer<typeof draftSchema>;
  enabled: boolean;
  onApplied?: (draft: z.infer<typeof draftSchema>) => void;
}) {
  const org = useIdentity().data!.organization_id!;
  const client = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [report, setReport] = useState<z.infer<typeof previewSchema> | null>(
    null,
  );
  const [reason, setReason] = useState("");
  const [source, setSource] = useState<{
    format: "csv" | "xlsx";
    content_base64: string;
  } | null>(null);
  const preview = useMutation({
    mutationFn: async () => {
      if (!file || file.size > 2097152)
        throw new Error("Choose a CSV or XLSX file no larger than 2 MB.");
      const format = file.name.toLowerCase().endsWith(".xlsx") ? "xlsx" : "csv";
      const bytes = new Uint8Array(await file.arrayBuffer());
      let raw = "";
      for (const byte of bytes) raw += String.fromCharCode(byte);
      const body = { format, content_base64: btoa(raw) } as const;
      const result = await apiRequest(
        `/api/v1/workforce/rota/drafts/${draft.id}/preview`,
        previewSchema,
        { method: "POST", body: { ...body, expected_version: draft.version } },
      );
      setSource(body);
      return result;
    },
    onSuccess: setReport,
  });
  const apply = useMutation({
    mutationFn: () =>
      apiRequest(
        `/api/v1/workforce/rota/drafts/${draft.id}/import`,
        draftSchema,
        {
          method: "POST",
          body: {
            ...source,
            expected_version: draft.version,
            preview_hash: report!.preview_hash,
            reason,
          },
        },
      ),
    onSuccess: async (next) => {
      await client.invalidateQueries({ queryKey: ["live", org] });
      onApplied?.(next);
    },
  });
  return (
    <section className="rounded-xl border border-border p-4 space-y-3">
      <h3>Import rota</h3>
      <p>
        CSV or XLSX · one worksheet · 2 MB maximum. Import replaces draft
        duties.
      </p>
      <a
        className="text-teal-dark underline"
        href="/templates/rota-import.csv"
        download
      >
        Download CSV headers
      </a>
      <label className="live-field">
        Rota file
        <input
          type="file"
          accept=".csv,.xlsx"
          disabled={!enabled || preview.isPending || apply.isPending}
          onChange={(e) => {
            setFile(e.target.files?.[0] ?? null);
            setSource(null);
            setReport(null);
            preview.reset();
          }}
        />
      </label>
      <button
        type="button"
        className={buttonClasses.secondary}
        disabled={!enabled || !file || preview.isPending}
        onClick={() => preview.mutate()}
      >
        Validate preview
      </button>
      <Notice error={preview.error} />
      <Notice error={apply.error} />
      {report && (
        <>
          <p role="status">
            {report.valid ? "Validated" : "Corrections required"} ·{" "}
            {report.rows} rows
          </p>
          {report.errors.map((e, i) => (
            <p key={i}>
              Row {e.row || "schedule"}: {e.code.replaceAll("_", " ")}
            </p>
          ))}
          {report.valid && (
            <>
              <label className="live-field">
                Import reason
                <input
                  value={reason}
                  minLength={10}
                  maxLength={500}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <button
                type="button"
                className={buttonClasses.primary}
                disabled={reason.trim().length < 10 || apply.isPending}
                onClick={() => apply.mutate()}
              >
                Apply reviewed import
              </button>
            </>
          )}
        </>
      )}
      {!enabled && <p>Rota import is awaiting server activation.</p>}
    </section>
  );
}
