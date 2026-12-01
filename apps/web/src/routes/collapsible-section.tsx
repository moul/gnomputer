import type { ReactNode } from "react";
import { useBrowserHomeStore } from "../shell/browser-home-store";

/** A Browser home section whose open or closed state survives a reload. */
export function CollapsibleSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  const collapsed = useBrowserHomeStore((s) => !!s.collapsed[id]);
  const toggleSection = useBrowserHomeStore((s) => s.toggleSection);

  return (
    <section className="realm-browser-home__section" data-collapsed={collapsed}>
      <button
        type="button"
        className="realm-browser-home__section-header"
        onClick={() => toggleSection(id)}
        aria-expanded={!collapsed}
      >
        <span className="realm-browser-home__section-caret" aria-hidden="true">
          {collapsed ? "▸" : "▾"}
        </span>
        <h3>{title}</h3>
      </button>
      {!collapsed && <div className="realm-browser-home__section-body">{children}</div>}
    </section>
  );
}
