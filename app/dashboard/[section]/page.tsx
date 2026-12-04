import { buttonClasses } from "@/lib/presentation";
import Link from "next/link";
import { notFound } from "next/navigation";
import { WorkspacePage } from "@/features/workspace/workspace-page";
import {
  AdministrationPage,
  type AdminSection,
} from "@/features/administration/administration-page";
import { currentDemoSession } from "@/lib/server/demo";
import { allowedSection } from "@/lib/navigation";
import { isDemo } from "@/lib/config";
import { LivePage } from "@/features/live/live-page";
const clinicalSections = [
  "patients",
  "actions",
  "connect",
  "handover",
] as const;
const adminSections = [
  "facilities",
  "employees",
  "team",
  "units",
  "access",
] as const;
export default async function Page({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!isDemo) {
    if (
      ![
        "facilities",
        "administrators",
        "employees",
        "workforce",
        "operations",
        "templates",
        "patients",
        "queue",
        "audit",
        "security",
        "connect",
        "worksite",
      ].includes(section)
    )
      notFound();
    return <LivePage section={section} />;
  }
  if (![...clinicalSections, ...adminSections].includes(section as never))
    notFound();
  const session = await currentDemoSession();
  if (session && !allowedSection(session.user.role, section))
    return (
      <div className="access-denied px-5 py-[60px]">
        <p className="eyebrow">ROLE-BASED WORKSPACE</p>
        <h1>This area belongs to another role.</h1>
        <p>
          Your account has access to the workspace and responsibilities assigned
          to it.
        </p>
        <Link href="/dashboard" className={buttonClasses.primary}>
          Back to my workspace
        </Link>
      </div>
    );
  if (adminSections.includes(section as never))
    return <AdministrationPage section={section as AdminSection} />;
  return (
    <WorkspacePage section={section as (typeof clinicalSections)[number]} />
  );
}
