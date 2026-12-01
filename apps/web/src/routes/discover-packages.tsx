import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSdk } from "../sdk-context";
import { useRecentActivity } from "../use-recent-activity";
import { ErrorState } from "../shell/error-state";
import { EmptyState } from "../shell/empty-state";
import { openInRealmTab } from "../shell/open-in-realm-tab";
import { focusOrReopen } from "../shell/open-ref";
import { formatNumber } from "../format-number";
import { packageKind, type PackageKind } from "../package-kind";

const PACKAGE_LIMIT = 2000;
// How many rows to render at once. Small enough that the initial DOM is
// cheap, large enough to fill any realistic window without a click.
const PAGE_SIZE = 100;

type SortKey = "path" | "activity";
type SortDir = "asc" | "desc";

/** The two kinds are genuinely different things to go looking for — a realm
 * is something to open and use, a pure package is something to import — so
 * each gets its own window rather than one list you have to read the paths
 * of to tell apart. Measured on Topaz: 196 realms and 145 libraries. */
const COPY: Record<"realm" | "library", { noun: string; empty: string }> = {
  realm: {
    noun: "realms",
    empty: "No realms match",
  },
  library: {
    noun: "libraries",
    empty: "No libraries match",
  },
};

export function DiscoverPackages({ kind = "realm" }: { kind?: Extract<PackageKind, "realm" | "library"> }) {
  const sdk = useSdk();
  const networkId = sdk.networks.getActive().id;
  const copy = COPY[kind];
  const [filter, setFilter] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("activity");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const {
    data: paths,
    error,
    isPending,
    refetch,
  } = useQuery({
    queryKey: ["all-packages", networkId],
    queryFn: async () => {
      const env = await sdk.rpc.listPackagesByPrefix("gno.land/", PACKAGE_LIMIT, new Date().toISOString());
      return env.data;
    },
    // One fetch shared by both windows — the chain has no separate "list
    // realms" call, so each filters the same listing rather than issuing
    // its own identical query.
    select: (all: string[]) => all.filter((p) => packageKind(p) === kind),
  });

  // Recent chain history plus anything seen live, shared with Browser's Home
  // "Recently active" — see use-recent-activity.ts. This column is the table's
  // DEFAULT SORT, and from the live feed alone it was "—" on every one of 137
  // rows, so the default ordering meant nothing at all.
  const { countByPath: activityByPath } = useRecentActivity();

  // A new filter means a new result set — showing page 5 of the previous
  // one would be confusing.
  useEffect(() => setVisibleCount(PAGE_SIZE), [filter, sortKey, sortDir]);

  function openPackage(packagePath: string) {
    openInRealmTab("realm", { packagePath });
    focusOrReopen("realm");
  }

  const sorted = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const filtered = needle ? (paths ?? []).filter((p) => p.toLowerCase().includes(needle)) : (paths ?? []);
    return [...filtered].sort((a, b) => {
      const cmp =
        sortKey === "path" ? a.localeCompare(b) : (activityByPath.get(a) ?? 0) - (activityByPath.get(b) ?? 0);
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [paths, filter, sortKey, sortDir, activityByPath]);

  // Render a page at a time instead of 500 rows up front. 500 interactive
  // rows is a lot of DOM to build before the user has even scrolled, and
  // it was rebuilt on every keystroke (AUD-039).
  const visible = sorted.slice(0, visibleCount);

  if (error) {
    return (
      <ErrorState message={`Could not list ${copy.noun}`} error={error} onRetry={() => void refetch()} />
    );
  }
  if (isPending || !paths) {
    return (
      <p className="state-line" aria-busy="true">
        Loading {copy.noun}…
      </p>
    );
  }

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "path" ? "asc" : "desc");
    }
  }

  function sortIndicator(key: SortKey): string {
    if (key !== sortKey) return "";
    return sortDir === "asc" ? " ▲" : " ▼";
  }


  return (
    <div className="discover-packages">
      <div className="discover-packages__toolbar">
        <input
          type="text"
          autoComplete="off"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by path…"
        />
        <span className="state-line">{formatNumber(paths.length)} {copy.noun}</span>
      </div>
      {sorted.length === 0 ? (
        // An empty chain and a filter that matches nothing are different
        // problems: only the second has a next step.
        filter.trim() ? (
          <EmptyState
            message={
              <>
                {copy.empty} &ldquo;{filter.trim()}&rdquo;.
              </>
            }
            action={{ label: "Clear filter", onClick: () => setFilter("") }}
          />
        ) : (
          <EmptyState message={`No ${copy.noun} are deployed on ${sdk.networks.getActive().name} yet.`} />
        )
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>
                <button type="button" onClick={() => toggleSort("path")}>
                  Path{sortIndicator("path")}
                </button>
              </th>
              <th>
                <button type="button" onClick={() => toggleSort("activity")}>
                  Activity{sortIndicator("activity")}
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((path) => (
              <tr key={path}>
                <td>
                  <button type="button" className="data-table__link" onClick={() => openPackage(path)}>
                    {path}
                  </button>
                </td>
                <td>{activityByPath.get(path) ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {sorted.length > visible.length && (
        <p className="state-line">
          Showing {formatNumber(visible.length)} of {formatNumber(sorted.length)} matches.{" "}
          <button type="button" onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}>
            Show more
          </button>
        </p>
      )}
    </div>
  );
}
