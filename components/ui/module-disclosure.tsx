"use client";

import { useState, type ReactNode } from "react";
import { Icon, type IconName } from "./icon";

/** Load on first opening; preserve draft state when subsequently collapsed. */
export function ModuleDisclosure({
  title,
  icon,
  children,
}: {
  title: string;
  icon: IconName;
  children?: ReactNode;
}) {
  const [visited, setVisited] = useState(false);
  return (
    <details
      className="module-disclosure"
      onToggle={(event) => {
        if (event.currentTarget.open) setVisited(true);
      }}
    >
      <summary>
        <span className="module-disclosure-icon">
          <Icon name={icon} size={23} />
        </span>
        <span>{title}</span>
        <Icon
          name="down"
          size={15}
          className="module-disclosure-chevron"
          outline
        />
      </summary>
      {visited && <div className="module-disclosure-body">{children}</div>}
    </details>
  );
}
