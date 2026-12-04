"use client";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { ChoiceLoader, useChoices } from "@/features/live/choices";
import { QueryState, stamp } from "@/features/live/shared";
import { teamRole } from "@/features/live/journey-contract";
import { employee } from "@/lib/api/identity-contract";
import { currentSchema } from "./contract";
import { ScheduleBoard } from "./board";
import type { RotaPerson } from "./calendar";
export function CurrentRota() {
  const org = useIdentity().data!.organization_id!;
  const query = useLiveQuery(org, "workforce/rota/current", currentSchema);
  const staff = useChoices(org, `identity/providers/${org}/members`, employee);
  const teams = useChoices(org, "workforce/roles", teamRole);
  const schedule = query.data?.schedule;
  const people: RotaPerson[] =
    staff.data?.pages
      .flatMap((page) => page.items)
      .filter((person) => person.role !== "provider_admin") ?? [];
  for (const slot of schedule?.definition.slots ?? []) {
    if (!people.some((person) => person.id === slot.membership_id))
      people.push({
        id: slot.membership_id,
        display_name: `Staff · ${slot.membership_id.slice(-6)}`,
        role: "directory pending",
      });
  }
  return (
    <section className="rota-planner">
      <QueryState query={query} />
      <ChoiceLoader query={staff} />
      <ChoiceLoader query={teams} />
      {schedule ? (
        <>
          <header className="rota-planner-header">
            <div>
              <p className="rota-kicker">
                PUBLISHED / REVISION {schedule.revision}
              </p>
              <h2>{schedule.name}</h2>
              <span className="rota-save-status">
                <i /> Published {stamp(schedule.created_at)}
              </span>
            </div>
            <button
              type="button"
              className="rota-secondary-button"
              onClick={() => query.refetch()}
            >
              Refresh
            </button>
          </header>
          <ScheduleBoard
            key={schedule.id}
            definition={schedule.definition}
            people={people}
            roles={teams.data?.pages.flatMap((page) => page.items) ?? []}
            loading={staff.isPending}
            readOnly
            add={() => {}}
            edit={() => {}}
          />
        </>
      ) : (
        query.data && (
          <div className="rota-library-empty">
            <h3>No published rota yet</h3>
            <p>
              Publish a reviewed draft to make the facility schedule available
              here.
            </p>
          </div>
        )
      )}
    </section>
  );
}
