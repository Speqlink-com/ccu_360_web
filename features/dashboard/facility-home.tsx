"use client";
import Link from "next/link";
import { useIdentity, useLiveQuery } from "@/features/identity/queries";
import { employee, pageOf, memberLabels } from "@/lib/api/identity-contract";
import { Icon, type IconName } from "@/components/ui/icon";
import { Heading, QueryState, Status } from "@/features/live/shared";
const controls: {
  href: string;
  title: string;
  detail: string;
  icon: IconName;
}[] = [
  {
    href: "/dashboard/employees",
    title: "Staff",
    detail: "Accounts & access",
    icon: "addUser",
  },
  {
    href: "/dashboard/operations?view=rota",
    title: "Rota & coverage",
    detail: "Schedules & shifts",
    icon: "clock",
  },
  {
    href: "/dashboard/workforce",
    title: "Departments & teams",
    detail: "Shared responsibilities",
    icon: "team",
  },
  {
    href: "/dashboard/templates",
    title: "Patient file studio",
    detail: "Design & publish forms",
    icon: "form",
  },
  {
    href: "/dashboard/worksite",
    title: "Facility access",
    detail: "Sites & trusted connections",
    icon: "location",
  },
  {
    href: "/dashboard/connect",
    title: "Messages",
    detail: "Your facility team",
    icon: "connect",
  },
];
export function FacilityHome() {
  const user = useIdentity().data!;
  const member = user.memberships.find(
    (m) => m.organization_id === user.organization_id,
  );
  const staff = useLiveQuery(
    user.organization_id,
    `identity/providers/${user.organization_id}/members?offset=0&limit=6`,
    pageOf(employee),
    true,
    30_000,
  );
  return (
    <div className="facility-home">
      <Heading
        title={member?.provider_name ?? "Your facility"}
        eyebrow="FACILITY WORKSPACE"
        detail=""
        actions={
          <Link className="care-text-button" href="/dashboard/audit">
            <Icon name="shield" size={18} />
            Access audit
          </Link>
        }
      />
      <section className="facility-welcome">
        <div>
          <span className="care-kicker">Facility administration</span>
          <h2>Manage your facility.</h2>
        </div>
        <Icon name="facilities" size={62} />
      </section>
      <nav className="facility-controls" aria-label="Facility controls">
        {controls.map((control) => (
          <Link href={control.href} key={control.href}>
            <span className="facility-control-icon">
              <Icon name={control.icon} size={31} />
            </span>
            <span>
              <strong>{control.title}</strong>
              <small>{control.detail}</small>
            </span>
            <Icon name="arrow" size={18} />
          </Link>
        ))}
      </nav>
      <section className="care-patient-list">
        <header className="care-panel-heading">
          <h2>Staff directory</h2>
          <Link href="/dashboard/employees" className="care-text-button">
            View all staff <Icon name="arrow" size={16} />
          </Link>
        </header>
        <QueryState query={staff} />
        <div className="facility-staff-preview">
          {staff.data?.items.map((person) => (
            <Link
              href="/dashboard/employees"
              className="facility-staff-row"
              key={person.id}
            >
              <span className="care-patient-avatar">
                {person.display_name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((n) => n[0])
                  .join("")}
              </span>
              <span>
                <strong>{person.display_name}</strong>
                <small>{memberLabels[person.role]}</small>
              </span>
              <Status value={person.status} />
            </Link>
          ))}
        </div>
        {staff.data && !staff.data.items.length && (
          <p className="care-empty">No staff added yet.</p>
        )}
      </section>
    </div>
  );
}
