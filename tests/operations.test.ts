import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { operationView } from "../features/operations/catalog";
import { productionNavigationFor } from "../lib/navigation";
import { ModuleDisclosure } from "../components/ui/module-disclosure";

test("facility operations is discoverable only to facility administrators", () => {
  assert.ok(productionNavigationFor("facility_admin").some((item) => item.href === "/dashboard/operations"));
  for (const role of ["ahs_admin", "doctor", "nurse", "receptionist", "allied_health"] as const) {
    assert.ok(!productionNavigationFor(role).some((item) => item.href === "/dashboard/operations"));
  }
});

test("unknown operations views cannot select arbitrary modules or external locations", () => {
  assert.equal(operationView("reports"), "reports");
  for (const input of [null, "", "//external.invalid", "../../security", "unknown", "REPORTS"]) {
    assert.equal(operationView(input), "rota");
  }
});

test("collapsed ledger tools do not mount clinical queries or render private contents", () => {
  let rendered = false;
  function PrivateTool(): never {
    rendered = true;
    throw new Error("Collapsed tool must not render");
  }
  const html = renderToStaticMarkup(createElement(ModuleDisclosure, { title: "Reports", icon: "outputs" }, createElement(PrivateTool)));
  assert.equal(rendered, false);
  assert.ok(html.includes("<summary"));
  assert.ok(!html.includes("module-disclosure-body"));
});
