"use client";
import Link from "next/link";
import { useState } from "react";
import { z } from "zod";
import { Icon } from "@/components/ui/icon";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { pageOf } from "@/lib/api/identity-contract";
import { Heading, Pager, QueryState, Status } from "@/features/live/shared";
import { PatientUpdate } from "@/features/agent/patient-update";
import { buttonClasses } from "@/lib/presentation";

const patientRow = z.object({
  id: z.string().uuid(),
  patient_name: z.string(),
  patient_identifier: z.string(),
  patient_ccu360_number: z.string().nullable().optional(),
  status: z.string(),
  unit: z.string(),
});
const size = 6;
export function CareHome() {
  const user = useIdentity().data!;
  const member = user.memberships.find(
    (m) => m.organization_id === user.organization_id,
  );
  const [offset, setOffset] = useState(0),
    [selected, setSelected] = useState<string | null>(null);
  const patients = useLiveQuery(
    user.organization_id,
    `journey/inbox?offset=${offset}&limit=${size + 1}`,
    pageOf(patientRow),
    true,
    15_000,
  );
  const rows = patients.data?.items.slice(0, size) ?? [];
  const current = rows.find((p) => p.id === selected) ?? rows[0];
  const reception = member?.role === "receptionist";
  return (
    <div className="care-home">
      <Heading
        eyebrow={member?.provider_name ?? "YOUR FACILITY"}
        title={reception ? "Reception" : "Your care workspace"}
        detail=""
        actions={
          <Link href="/dashboard/patients" className={buttonClasses.primary}>
            <Icon name="search" size={18} />
            {reception ? "Find or register patient" : "Find a patient"}
          </Link>
        }
      />
      <nav className="care-shortcuts" aria-label="Workspace shortcuts">
        <Link href="/dashboard/patients">
          <Icon name="patients" size={27} />
          <span>
            <strong>Patients</strong>
            <small>Profiles & care records</small>
          </span>
          <Icon name="arrow" size={18} />
        </Link>
        <Link href="/dashboard/queue">
          <Icon name="actions" size={27} />
          <span>
            <strong>My work</strong>
            <small>Actions & shift coverage</small>
          </span>
          <Icon name="arrow" size={18} />
        </Link>
        <Link href="/dashboard/connect">
          <Icon name="connect" size={27} />
          <span>
            <strong>Messages</strong>
            <small>Your facility team</small>
          </span>
          <Icon name="arrow" size={18} />
        </Link>
      </nav>
      <div className="care-home-grid">
        <section className="care-patient-list">
          <header className="care-panel-heading">
            <span className="care-panel-title">
              <Icon name="bed" size={22} />
              <h2>Patients in your care</h2>
            </span>
            <button
              className="care-text-button"
              aria-label="Refresh patients"
              disabled={patients.isFetching}
              onClick={() => patients.refetch()}
            >
              <Icon name="refresh" size={18} />
            </button>
          </header>
          <QueryState query={patients} />
          <div className="care-patient-scroll">
            {rows.map((patient) => (
              <button
                key={patient.id}
                className={`care-patient-row ${current?.id === patient.id ? "is-selected" : ""}`}
                aria-pressed={current?.id === patient.id}
                onClick={() => setSelected(patient.id)}
              >
                <span className="care-patient-avatar">
                  {patient.patient_name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join("")}
                </span>
                <span className="care-patient-copy">
                  <strong>{patient.patient_name}</strong>
                  <small>
                    {patient.patient_ccu360_number
                      ? `${patient.patient_ccu360_number} · `
                      : ""}
                    IP {patient.patient_identifier}
                  </small>
                  <small>{patient.unit || "Location not recorded"}</small>
                </span>
                <Status value={patient.status} />
                <Icon name="right" size={16} />
              </button>
            ))}
          </div>
          {patients.data && !rows.length && (
            <div className="care-empty">
              <Icon name="patients" size={38} />
              <p>No linked patients on this page.</p>
              <Link href="/dashboard/patients" className="care-text-button">
                Open patient directory <Icon name="arrow" size={16} />
              </Link>
            </div>
          )}
          {patients.data && (
            <Pager
              offset={offset}
              size={size}
              count={rows.length}
              hasMore={patients.data.items.length > size}
              change={(value) => {
                setOffset(value);
                setSelected(null);
              }}
            />
          )}
        </section>
        <div className="care-selected-patient">
          {current && !patients.isError ? (
            <>
              <div className="care-selected-heading">
                <div>
                  <span className="care-kicker">Patient overview</span>
                  <h2>{current.patient_name}</h2>
                </div>
                <Link
                  href={`/dashboard/patients/${current.id}`}
                  className={buttonClasses.primary}
                >
                  Open patient <Icon name="arrow" size={17} />
                </Link>
              </div>
              <PatientUpdate
                key={`${user.organization_id}:${current.id}`}
                encounterId={current.id}
                compact
              />
            </>
          ) : (
            <div className="care-selection-empty">
              <Icon name="form" size={52} />
              <h2>Select a patient</h2>
              <p>Their latest information and your team’s work appear here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
