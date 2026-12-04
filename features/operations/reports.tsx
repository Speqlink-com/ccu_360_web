"use client";
import { OutputRetention, OutputTemplates } from "@/features/output360/templates";

export function ReportAdministration() {
  return (
    <div className="operations-report-grid">
      <OutputTemplates />
      <OutputRetention />
    </div>
  );
}
