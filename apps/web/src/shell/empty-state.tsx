import type { ReactNode } from "react";

/** What to show when a view has nothing in it: a sentence saying what is
 * missing and, when there is an obvious next step, one button that takes it.
 * The empty counterpart to `ErrorState`, and deliberately as small: it reuses
 * `state-line` so every empty view reads the same, rather than each window
 * wording and styling its own. Leave `action` out when the only next step is
 * something already on screen (the search box right above, say). */
export interface EmptyStateAction {
  label: string;
  onClick: () => void;
}

export function EmptyState({
  message,
  action,
}: {
  message: ReactNode;
  action?: EmptyStateAction;
}) {
  return (
    <p className="state-line" data-empty="true">
      {message}
      {action && (
        <button type="button" className="state-line__action" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </p>
  );
}
