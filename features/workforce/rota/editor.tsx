"use client";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Icon } from "@/components/ui/icon";
import { SideDrawer } from "@/components/ui/side-drawer";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { employee } from "@/lib/api/identity-contract";
import { teamRole } from "@/features/live/journey-contract";
import {
  ActionButton,
  ActionForm,
  Field,
  Notice,
  QueryState,
  value,
} from "@/features/live/shared";
import { ChoiceLoader, useChoices } from "@/features/live/choices";
import { draftSchema, readinessSchema, type Definition } from "./contract";
import {
  conflictingDuties,
  type Duty,
  type RotaPerson,
  validateDuty,
} from "./calendar";
import { ScheduleBoard } from "./board";
import { DutyDrawer } from "./duty-drawer";
import { RotaSetup } from "./setup";
import { ImportForm } from "./import-form";
import { descriptions } from "@/lib/api/error-messages";

export function RotaEditor({
  id,
  headVersion,
  publishing,
  importing,
  close,
}: {
  id: string;
  headVersion: number;
  publishing: boolean;
  importing: boolean;
  close: () => void;
}) {
  const org = useIdentity().data!.organization_id!;
  const query = useLiveQuery(org, `workforce/rota/drafts/${id}`, draftSchema);
  return (
    <>
      <QueryState query={query} />
      {query.data && (
        <DraftEditor
          key={id}
          draft={query.data}
          headVersion={headVersion}
          publishing={publishing}
          importing={importing}
          close={close}
        />
      )}
    </>
  );
}
function DraftEditor({
  draft,
  headVersion,
  publishing,
  importing,
  close,
}: {
  draft: z.infer<typeof draftSchema>;
  headVersion: number;
  publishing: boolean;
  importing: boolean;
  close: () => void;
}) {
  const org = useIdentity().data!.organization_id!;
  const [saved, setSaved] = useState(draft);
  const [definition, setDefinition] = useState<Definition>(draft.definition);
  const [name, setName] = useState(draft.name);
  const [tab, setTab] = useState<"schedule" | "setup" | "review">("schedule");
  const [dialog, setDialog] = useState<"save" | "import" | "publish" | null>(
    null,
  );
  const [selection, setSelection] = useState<{
    slot?: Duty;
    person?: string;
    day?: string;
  } | null>(null);
  const [localError, setLocalError] = useState<Error | null>(null);
  const roles = useChoices(org, "workforce/roles", teamRole);
  const people = useChoices(org, `identity/providers/${org}/members`, employee);
  const allPeople =
    people.data?.pages
      .flatMap((p) => p.items)
      .filter((p) => p.status === "active" && p.role !== "provider_admin") ??
    [];
  const allRoles =
    roles.data?.pages.flatMap((p) => p.items).filter((r) => r.active) ?? [];
  const directoryReady =
    !people.hasNextPage &&
    !roles.hasNextPage &&
    !people.isPending &&
    !roles.isPending &&
    !people.error &&
    !roles.error;
  const stale = draft.version > saved.version;
  const schedulePeople: RotaPerson[] = [...allPeople];
  for (const slot of definition.slots) {
    if (!schedulePeople.some((person) => person.id === slot.membership_id)) {
      const known = people.data?.pages
        .flatMap((page) => page.items)
        .find((person) => person.id === slot.membership_id);
      schedulePeople.push({
        id: slot.membership_id,
        display_name:
          known?.display_name ??
          `Unavailable staff · ${slot.membership_id.slice(-6)}`,
        role: known?.role ?? "unavailable",
      });
    }
  }
  const dirty =
    name !== saved.name ||
    JSON.stringify(definition) !== JSON.stringify(saved.definition);
  const readiness = useLiveQuery(
    org,
    `workforce/rota/drafts/${saved.id}/readiness?expected_version=${saved.version}`,
    readinessSchema,
    tab === "review" && !dirty && !stale,
  );
  const serverReady =
    !!readiness.data?.valid &&
    !!readiness.data?.publishing_enabled &&
    !readiness.error;
  const conflicts = conflictingDuties(definition.slots);
  const invalid = definition.slots.filter(
    (slot) =>
      validateDuty(slot, definition) ||
      (slot.kind !== "leave" &&
        !allRoles.some((role) => role.id === slot.role_id)) ||
      (slot.replaces_key &&
        !definition.slots.some((other) => other.key === slot.replaces_key)),
  );
  const unavailable = definition.slots.filter(
    (slot) => !allPeople.some((person) => person.id === slot.membership_id),
  );
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const guardNavigation = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.target === "_blank" ||
        link.hasAttribute("download")
      )
        return;
      const destination = new URL(link.href, window.location.href);
      if (
        destination.href === window.location.href ||
        (destination.pathname === location.pathname &&
          destination.search === location.search)
      )
        return;
      if (!window.confirm("Leave this rota and discard unsaved changes?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", guardNavigation, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", guardNavigation, true);
    };
  }, [dirty]);
  const set = (next: Definition) => {
    setDefinition(next);
    setLocalError(null);
  };
  const exit = () => {
    if (
      !dirty ||
      window.confirm("Leave this rota and discard unsaved changes?")
    )
      close();
  };
  const complete =
    definition.slots.length > 0 &&
    !invalid.length &&
    !conflicts.size &&
    !unavailable.length &&
    directoryReady &&
    !stale;
  return (
    <div className="rota-planner">
      <header className="rota-planner-header">
        <div className="rota-planner-identity">
          <button
            type="button"
            className="rota-back"
            onClick={exit}
            aria-label="Back to rota library"
          >
            <Icon name="left" outline />
          </button>
          <div>
            <p className="rota-kicker">FACILITY ROTA / DRAFT {saved.version}</p>
            <h2>{name || "Untitled rota"}</h2>
            <span className={`rota-save-status ${dirty ? "is-dirty" : ""}`}>
              <i />
              {dirty ? "Unsaved changes" : "All changes saved"}
            </span>
          </div>
        </div>
        <div className="rota-primary-actions">
          <button
            type="button"
            className="rota-secondary-button"
            onClick={() => setDialog("save")}
            disabled={!dirty || stale}
          >
            Save draft
          </button>
          <button
            type="button"
            className="rota-primary-button"
            onClick={() => setTab("review")}
          >
            <Icon name="shield" size={19} /> Review & publish
          </button>
        </div>
      </header>
      {stale && (
        <div className="rota-stale-notice" role="status">
          <span>
            A newer version was saved by another administrator. Reload it before
            saving or publishing.
          </span>
          <button
            type="button"
            className="rota-text-button"
            onClick={() => {
              if (
                !dirty ||
                window.confirm(
                  "Load the latest saved version and discard your unsaved changes?",
                )
              ) {
                setSaved(draft);
                setName(draft.name);
                setDefinition(draft.definition);
                setSelection(null);
                setDialog(null);
              }
            }}
          >
            Load latest version
          </button>
        </div>
      )}
      <div className="rota-summary-strip">
        <div>
          <Icon name="team" size={23} />
          <span>
            <b>{new Set(definition.slots.map((s) => s.membership_id)).size}</b>{" "}
            Scheduled staff
          </span>
        </div>
        <div>
          <Icon name="clock" size={23} outline />
          <span>
            <b>{definition.slots.filter((s) => s.kind !== "leave").length}</b>{" "}
            Duty assignments
          </span>
        </div>
        <div>
          <Icon name="handover" size={23} outline />
          <span>
            <b>{definition.slots.filter((s) => s.kind === "on_call").length}</b>{" "}
            On-call duties
          </span>
        </div>
        <div className={conflicts.size ? "has-warning" : ""}>
          <Icon name="shield" size={23} />
          <span>
            <b>{conflicts.size}</b> Overlapping duties
          </span>
        </div>
      </div>
      <div className="rota-workspace-nav">
        <nav aria-label="Rota workspace">
          {(
            [
              ["schedule", "Schedule"],
              ["setup", "Schedule setup"],
              ["review", "Review & publish"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-current={tab === id ? "page" : undefined}
              onClick={() => setTab(id)}
            >
              {label}
              {id === "review" && conflicts.size > 0 && <i>{conflicts.size}</i>}
            </button>
          ))}
        </nav>
        <div>
          <button
            type="button"
            className="rota-text-button"
            onClick={() => setDialog("import")}
            disabled={dirty}
          >
            Import rota
          </button>
          <button
            type="button"
            className="rota-add-duty"
            onClick={() => setSelection({})}
          >
            <Icon name="plus" size={16} outline /> Add duty
          </button>
        </div>
      </div>
      <div className="rota-choice-status">
        <ChoiceLoader query={people} />
        <ChoiceLoader query={roles} />
      </div>
      {tab === "schedule" && (
        <ScheduleBoard
          definition={definition}
          people={schedulePeople}
          roles={allRoles}
          loading={people.isPending}
          add={(person, day) => setSelection({ person, day })}
          edit={(slot) => setSelection({ slot })}
        />
      )}
      {tab === "setup" && (
        <section className="rota-setup-panel">
          <div className="rota-section-title">
            <Icon name="settings" size={27} />
            <div>
              <h3>Build your scheduling rules</h3>
              <p>Shift codes, specialties and facility preferences.</p>
            </div>
          </div>
          <RotaSetup
            name={name}
            setName={setName}
            definition={definition}
            set={set}
            people={allPeople}
            onError={setLocalError}
          />
        </section>
      )}
      {tab === "review" && (
        <section className="rota-review">
          <div className="rota-review-main">
            <span className="rota-review-seal">
              <Icon name="shield" size={38} />
            </span>
            <p className="rota-kicker">RELEASE CHECK</p>
            <h3>
              One shared schedule.
              <br />A clear handover.
            </h3>
            <p>
              Review this draft before replacing the facility’s active rota.
            </p>
            <ul className="rota-checklist">
              <li data-ok={definition.slots.length > 0}>
                <Icon
                  name={definition.slots.length ? "check" : "clock"}
                  outline
                />
                <span>
                  {definition.slots.length
                    ? `${definition.slots.length} duties prepared`
                    : "Add at least one duty"}
                </span>
              </li>
              <li data-ok={!dirty}>
                <Icon name={dirty ? "clock" : "check"} outline />
                <span>
                  {dirty
                    ? "Save your latest changes"
                    : `Draft version ${saved.version} saved`}
                </span>
              </li>
              <li data-ok={!conflicts.size}>
                <Icon name={conflicts.size ? "clock" : "check"} outline />
                <span>
                  {conflicts.size
                    ? `${conflicts.size} overlapping duties to review`
                    : "No overlapping duties detected"}
                </span>
              </li>
              <li
                data-ok={
                  !!directoryReady && !invalid.length && !unavailable.length
                }
              >
                <Icon
                  name={
                    !directoryReady || invalid.length || unavailable.length
                      ? "clock"
                      : "check"
                  }
                  outline
                />
                <span>
                  {!directoryReady
                    ? "Load the complete staff and care-team directory"
                    : invalid.length || unavailable.length
                      ? "Review missing staff, shift codes or team assignments"
                      : "Duty assignments checked"}
                </span>
              </li>
              <li data-ok={publishing}>
                <Icon name={publishing ? "check" : "clock"} outline />
                <span>
                  {publishing
                    ? "Publication enabled"
                    : "Publication not enabled for this facility"}
                </span>
              </li>
            </ul>
            {!dirty && (
              <div className="rota-server-review">
                <QueryState query={readiness} />
                {readiness.data?.issues.map((issue) => (
                  <p key={issue} role="status">
                    {descriptions[issue] ?? "Review this rota’s configuration and duty assignments."}
                  </p>
                ))}
              </div>
            )}
            <div className="rota-review-actions">
              {dirty ? (
                <button
                  type="button"
                  className="rota-primary-button"
                  onClick={() => setDialog("save")}
                >
                  Save draft first
                </button>
              ) : (
                <button
                  type="button"
                  className="rota-primary-button"
                  disabled={!publishing || !complete || !serverReady}
                  onClick={() => setDialog("publish")}
                >
                  <Icon name="shield" size={18} /> Approve & publish
                </button>
              )}
              <button
                type="button"
                className="rota-text-button"
                onClick={() => setTab("schedule")}
              >
                Return to schedule
              </button>
            </div>
            {!publishing && (
              <p className="rota-activation-note">
                Drafting is available. Publishing needs platform activation;
                your draft will be retained.
              </p>
            )}
          </div>
          <aside className="rota-review-aside">
            <h4>Publication details</h4>
            <dl>
              <div>
                <dt>Facility timezone</dt>
                <dd>{definition.timezone}</dd>
              </div>
              <div>
                <dt>Shift codes</dt>
                <dd>{definition.shift_codes.length}</dd>
              </div>
              <div>
                <dt>Specialties</dt>
                <dd>{definition.specialties.length}</dd>
              </div>
              <div>
                <dt>Handover lead</dt>
                <dd>{definition.handover_lead_minutes} minutes</dd>
              </div>
              <div>
                <dt>Active schedule revision</dt>
                <dd>{headVersion || "No active schedule"}</dd>
              </div>
            </dl>
            <p>
              Publication records your approval and replaces the active
              schedule. Patient-file permissions continue to follow care-team
              roles.
            </p>
            <ActionButton
              scope={org}
              path={`workforce/rota/drafts/${saved.id}`}
              method="DELETE"
              body={{
                expected_version: saved.version,
                reason: "Archived unused rota draft from workforce editor",
              }}
              confirm="Archive this draft? Published schedules remain available."
              onSuccess={close}
            >
              Archive draft
            </ActionButton>
          </aside>
        </section>
      )}
      <Notice error={localError} />
      {selection && (
        <DutyDrawer
          definition={definition}
          people={allPeople}
          roles={allRoles}
          selected={selection}
          close={() => setSelection(null)}
          save={(slot) =>
            set({
              ...definition,
              slots: definition.slots.some((s) => s.key === slot.key)
                ? definition.slots.map((s) => (s.key === slot.key ? slot : s))
                : [...definition.slots, slot],
            })
          }
          remove={(key) =>
            set({
              ...definition,
              slots: definition.slots.filter((s) => s.key !== key),
            })
          }
        />
      )}
      {dialog === "save" && (
        <SideDrawer
          closeLabel="Close draft save"
          title="Save rota draft"
          subtitle="Record what changed before saving this version."
          eyebrow="ROTA / SAVE"
          onClose={() => setDialog(null)}
          className="rota-duty-drawer"
        >
          <ActionForm
            scope={org}
            path={`workforce/rota/drafts/${saved.id}`}
            method="PUT"
            label="Save changes"
            reset={false}
            disabled={stale}
            body={(data) => ({
              name,
              definition,
              expected_version: saved.version,
              reason: value(data, "reason"),
            })}
            onSuccess={(result) => {
              const next = draftSchema.parse(result);
              setSaved(next);
              setName(next.name);
              setDefinition(next.definition);
              setDialog(null);
            }}
          >
            <Field
              name="reason"
              label="Change reason"
              minLength={10}
              maxLength={500}
            />
            <p className="rota-form-note">
              {definition.slots.length} duties · expected draft version{" "}
              {saved.version}
            </p>
          </ActionForm>
        </SideDrawer>
      )}
      {dialog === "import" && (
        <SideDrawer
          closeLabel="Close rota import"
          title="Import a rota"
          subtitle="Validate your file before applying its duties."
          eyebrow="ROTA / IMPORT"
          onClose={() => setDialog(null)}
          className="rota-duty-drawer"
        >
          {!importing && (
            <p className="rota-activation-note">
              Import is not enabled. Download the template and prepare your
              schedule, or add duties in the planner.
            </p>
          )}
          <ImportForm
            draft={saved}
            enabled={importing && !stale}
            onApplied={(next) => {
              setSaved(next);
              setName(next.name);
              setDefinition(next.definition);
              setDialog(null);
            }}
          />
        </SideDrawer>
      )}
      {dialog === "publish" && (
        <SideDrawer
          closeLabel="Close rota publication"
          title="Approve & publish"
          subtitle={name}
          eyebrow="ROTA / PUBLICATION"
          onClose={() => setDialog(null)}
          className="rota-duty-drawer"
        >
          <ActionForm
            scope={org}
            path={`workforce/rota/drafts/${saved.id}/publish`}
            label="Publish facility rota"
            disabled={!publishing || dirty || !complete || !serverReady}
            body={(data) => ({
              expected_version: saved.version,
              expected_head_version:
                readiness.data?.head_version ?? headVersion,
              approved: true,
              reason: value(data, "reason"),
            })}
            onSuccess={close}
            successMessage="Rota published."
          >
            <p>
              This replaces the current facility schedule with{" "}
              {definition.slots.length} duty assignments.
            </p>
            <Field
              name="reason"
              label="Approval reason"
              minLength={10}
              maxLength={500}
            />
          </ActionForm>
        </SideDrawer>
      )}
    </div>
  );
}
