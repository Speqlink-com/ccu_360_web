import type { IconName } from "@/components/ui/icon";

export const operationViews = [
  { id: "rota", title: "Rota & coverage", icon: "team" },
  { id: "automation", title: "Workflow & integrations", icon: "connect" },
  { id: "assistant", title: "Coordination assistant", icon: "shield" },
  { id: "reports", title: "Output360", icon: "outputs" },
] as const satisfies ReadonlyArray<{
  id: string;
  title: string;
  icon: IconName;
}>;
export type OperationView = (typeof operationViews)[number]["id"];
export function operationView(value: string | null): OperationView {
  return operationViews.find((view) => view.id === value)?.id ?? "rota";
}
