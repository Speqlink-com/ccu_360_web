"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Icon } from "@/components/ui/icon";
import { CCU360Loader } from "@/components/ui/ccu-loader";
import { Heading } from "@/features/live/shared";
import { useIdentity } from "@/features/identity/queries";
import { operationView, operationViews } from "./catalog";

const loading = () => (
  <CCU360Loader label="Loading care operations" variant="section" />
);
const Rota = dynamic(
  () => import("@/features/workforce/rota/panel").then((m) => m.RotaPanel),
  { loading },
);
const Integrations = dynamic(
  () => import("@/features/orchestration/admin").then((m) => m.IntegrationAdmin),
  { loading },
);
const Assistant = dynamic(
  () => import("@/features/agent/policy").then((m) => m.AgentPolicy),
  { loading },
);
const Reports = dynamic(
  () => import("./reports").then((m) => m.ReportAdministration),
  { loading },
);

export function OperationsPage() {
  const user = useIdentity().data!;
  const current = operationView(useSearchParams().get("view"));
  return (
    <div className="operations-page" key={`${user.id}:${user.organization_id}`}>
      <Heading
        title="Care operations"
        eyebrow="FACILITY MANAGEMENT"
        detail="Manage coverage, approved workflows and reporting for your facility."
      />
      <nav className="operations-navigation" aria-label="Care operations">
        {operationViews.map((item) => (
          <Link
            key={item.id}
            href={`/dashboard/operations?view=${item.id}`}
            aria-current={item.id === current ? "page" : undefined}
          >
            <span className="operations-icon">
              <Icon name={item.icon} size={25} />
            </span>
            <span>{item.title}</span>
          </Link>
        ))}
      </nav>
      <div
        className="operations-content"
        key={`${user.id}:${user.organization_id}:${current}`}
      >
        {current === "rota" && <Rota />}
        {current === "automation" && <Integrations />}
        {current === "assistant" && <Assistant />}
        {current === "reports" && <Reports />}
      </div>
    </div>
  );
}
