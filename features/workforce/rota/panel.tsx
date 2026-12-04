"use client";
import "./rota.css";
import { useState } from "react";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { SideDrawer } from "@/components/ui/side-drawer";
import { Icon } from "@/components/ui/icon";
import {
  ActionForm,
  Field,
  Pager,
  QueryState,
  stamp,
  value,
} from "@/features/live/shared";
import { draftSchema, listSchema, empty } from "./contract";
import { CurrentRota } from "./current";
import { RotaEditor } from "./editor";
import { CoveragePanel, NotificationPolicyPanel } from "./coverage-policy";

export function RotaPanel() {
  const identity = useIdentity().data!;
  const org = identity.organization_id!;
  const facility =
    identity.memberships.find((m) => m.organization_id === org)
      ?.provider_name ?? "Your facility";
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [tab, setTab] = useState<
    "schedules" | "published" | "coverage" | "notifications"
  >("schedules");
  const list = useLiveQuery(
    org,
    `workforce/rota?offset=${offset}&limit=9`,
    listSchema,
  );
  if (selected)
    return (
      <RotaEditor
        key={`${org}:${selected}`}
        id={selected}
        headVersion={list.data?.head_version ?? 0}
        publishing={list.data?.publishing_enabled ?? false}
        importing={list.data?.import_enabled ?? false}
        close={() => setSelected(null)}
      />
    );
  return (
    <div className="rota-hub">
      <section className="rota-hub-hero">
        <div>
          <span className="rota-kicker">WORKFORCE / {facility}</span>
          <h2>
            The right people.
            <br />
            <span>Every shift.</span>
          </h2>
          <p>Your facility’s scheduling and care coverage workspace.</p>
          <div className="rota-hero-status">
            <i />
            <span>
              {list.data?.active_revision_id
                ? `Live schedule · revision ${list.data.head_version}`
                : list.isPending
                  ? "Loading schedules"
                  : list.error
                    ? "Schedule status unavailable"
                    : "Ready for your first published schedule"}
            </span>
          </div>
        </div>
        <div className="rota-hero-side">
          <span className="rota-hero-emblem">
            <Icon name="team" size={58} />
          </span>
          <button
            type="button"
            className="rota-primary-button"
            onClick={() => setCreating(true)}
          >
            <Icon name="plus" size={18} outline /> Create a rota
          </button>
          <span>Draft · Review · Publish</span>
        </div>
      </section>
      <div className="rota-hub-tabs">
        <nav aria-label="Rota administration">
          {(
            [
              ["schedules", "Schedule library", "clock"],
              ["published", "Published rota", "check"],
              ["coverage", "Current coverage", "shield"],
              ["notifications", "Notifications", "bell"],
            ] as const
          ).map(([id, label, icon]) => (
            <button
              type="button"
              key={id}
              aria-current={id === tab ? "page" : undefined}
              onClick={() => setTab(id)}
            >
              <Icon name={icon} size={20} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </div>
      {tab === "schedules" && (
        <section className="rota-library">
          <div className="rota-library-heading">
            <div>
              <p className="rota-kicker">YOUR SCHEDULES</p>
              <h3>Plan the next handover</h3>
            </div>
            <span
              className={`rota-capability ${list.data?.publishing_enabled ? "is-enabled" : ""}`}
            >
              <Icon
                name={list.data?.publishing_enabled ? "check" : "shield"}
                size={15}
                outline
              />
              {list.data
                ? list.data.publishing_enabled
                  ? "Publishing enabled"
                  : "Drafting available"
                : "Checking capabilities"}
            </span>
          </div>
          <QueryState query={list} />
          {list.data && (
            <>
              <div className="rota-library-grid">
                {list.data.items.slice(0, 8).map((row) => (
                  <button
                    type="button"
                    key={row.id}
                    className="rota-schedule-card"
                    onClick={() => setSelected(row.id)}
                  >
                    <div className="rota-card-top">
                      <span className="rota-card-icon">
                        <Icon name="clock" size={25} outline />
                      </span>
                      <span className="rota-draft-badge">
                        Draft v{row.version}
                      </span>
                    </div>
                    <h4>{row.name}</h4>
                    <p>{row.slots} duty assignments</p>
                    <div className="rota-card-miniature" aria-hidden="true">
                      {Array.from({ length: 28 }, (_, index) => (
                        <i key={index} />
                      ))}
                    </div>
                    <footer>
                      <span>Updated {stamp(row.updated_at)}</span>
                      <span className="rota-card-open">
                        Open planner <Icon name="right" size={16} outline />
                      </span>
                    </footer>
                  </button>
                ))}
              </div>
              {!list.data.items.length && (
                <div className="rota-library-empty">
                  <div className="rota-empty-calendar" aria-hidden="true">
                    <span>M</span>
                    <span>T</span>
                    <span>W</span>
                    <span>T</span>
                    <span>F</span>
                    {Array.from({ length: 15 }, (_, i) => (
                      <i key={i} />
                    ))}
                  </div>
                  <h4>A clear schedule starts here</h4>
                  <p>
                    Build a shared rota for your staff, care teams and on-call
                    cover.
                  </p>
                  <button
                    type="button"
                    className="rota-primary-button"
                    onClick={() => setCreating(true)}
                  >
                    <Icon name="plus" size={17} outline /> Create your first
                    rota
                  </button>
                </div>
              )}
              <Pager
                offset={offset}
                count={Math.min(list.data.items.length, 8)}
                size={8}
                hasMore={list.data.items.length > 8}
                change={setOffset}
              />
            </>
          )}
        </section>
      )}
      {tab === "published" && <CurrentRota />}
      {tab === "coverage" && (
        <div className="rota-support-panel">
          <CoveragePanel />
        </div>
      )}
      {tab === "notifications" && (
        <div className="rota-support-panel">
          <NotificationPolicyPanel />
        </div>
      )}
      {creating && (
        <SideDrawer
          title="Create a rota"
          subtitle="Give this schedule a name and choose a starting point."
          eyebrow="WORKFORCE / NEW SCHEDULE"
          closeLabel="Close new rota"
          className="rota-duty-drawer"
          onClose={() => setCreating(false)}
        >
          <ActionForm
            scope={org}
            path="workforce/rota"
            label="Create & open planner"
            body={(data) => ({
              name: value(data, "name"),
              definition: {
                ...empty,
                shift_codes:
                  value(data, "starter") === "standard"
                    ? [
                        { code: "D", label: "Day duty" },
                        { code: "N", label: "Night duty" },
                        { code: "OC", label: "On call" },
                        { code: "L", label: "Leave" },
                      ]
                    : [],
              },
            })}
            onSuccess={(result) => {
              setCreating(false);
              setSelected(draftSchema.parse(result).id);
            }}
          >
            <Field
              name="name"
              label="Schedule name"
              minLength={2}
              maxLength={120}
            />
            <Field
              name="starter"
              label="Shift-code starting point"
              defaultValue="standard"
            >
              <option value="standard">Day, night, on call & leave</option>
              <option value="custom">Blank — use my facility’s codes</option>
            </Field>
            <div className="rota-form-note">
              <Icon name="shield" size={19} /> Your schedule starts as a private
              draft. You can edit every code before publishing.
            </div>
          </ActionForm>
        </SideDrawer>
      )}
    </div>
  );
}
