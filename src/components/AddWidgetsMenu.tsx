"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setHomeWidget } from "@/app/actions";

type Option = { id: string; label: string };

// "+ Add widgets" on Home: tick a card to show it, untick to hide it.
export function AddWidgetsMenu({ enabled, options }: { enabled: string[]; options: Option[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function toggle(id: string, on: boolean) {
    startTransition(async () => {
      await setHomeWidget(id, on);
      router.refresh();
    });
  }

  return (
    <details className="menu">
      <summary className="stat-pill">+ Add widgets</summary>
      <div className="menu-panel widget-panel">
        <p className="menu-title">Home widgets</p>
        <label className="widget-option">
          <input type="checkbox" checked disabled />
          <span>My tasks (always on)</span>
        </label>
        <label className="widget-option">
          <input type="checkbox" checked disabled />
          <span>Projects (always on)</span>
        </label>
        {options.map((o) => (
          <label key={o.id} className="widget-option">
            <input
              type="checkbox"
              checked={enabled.includes(o.id)}
              disabled={pending}
              onChange={(e) => toggle(o.id, e.target.checked)}
            />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
    </details>
  );
}
