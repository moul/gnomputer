import { useState } from "react";
import { focusOrReopen, openRef } from "./open-ref";
import { openExplorer } from "./open-explorer";
import { openDedicatedApp } from "./open-dedicated-app";
import { useAvailableDedicatedApps } from "./use-available-dedicated-apps";
import { useIslandPopoverStore } from "./island-popover-store";
import { suggestedRealmRef, suggestedRealmsFor } from "./suggested-realms";
import { useSdk } from "../sdk-context";
import { useShellStore } from "../store";

// Discover isn't a real app of its own — each of these is a genuinely
// independent app/window (app-registry.ts, hiddenFromIsland: true), just
// grouped here as a hover-only dropdown since there's no reason each one
// needs its own island icon too. Same emoji as each window's own icon.
const DISCOVER_ITEMS: { id: string; emoji: string; label: string }[] = [
  { id: "users", emoji: "👤", label: "Users" },
  { id: "realms", emoji: "📦", label: "Realms" },
  { id: "libraries", emoji: "🧩", label: "Developer libraries" },
  { id: "transactions", emoji: "🧾", label: "Transactions" },
  { id: "tokens", emoji: "🪙", label: "Tokens" },
  { id: "governance", emoji: "🏛️", label: "Governance" },
];

export const DISCOVER_WINDOW_IDS = DISCOVER_ITEMS.map((item) => item.id);

// Faucet Hub covers every gno.land faucet (Topaz, Boards2 Mobile, ...) from
// one shared page — confirmed live (lists "Topaz Faucet" among others). No
// per-network URL needed, unlike explorerUrl/gnockpitUrl, since it's one
// community-run hub rather than a per-deployment tool. Opens externally
// rather than in a dedicated window — it's a one-off "go do this on the
// real site" action, not a tool worth keeping embedded/pinned open like
// the Explorer or Gnockpit windows.
const FAUCET_HUB_URL = "https://faucet.gno.land";

// gnoscan.io (Onbloc's own hosted explorer — a distinct tool from mygnoscan/
// "Explorer" above, which is a separate, self-hosted-per-network instance)
// selects its chain via a ?chainId= query param — confirmed live
// (https://gnoscan.io/?chainId=topaz-1 returns 200). Opens externally like
// Faucet, not as a dedicated window, since it's not one this app has any
// tighter integration with (no per-realm/address deep links into it yet).
function gnoscanUrl(chainId: string): string {
  return `https://gnoscan.io/?chainId=${encodeURIComponent(chainId)}`;
}

export function IslandDiscoverMenu() {
  const activeNetworkId = useShellStore((s) => (s.networkHydrated ? s.activeNetworkId : null));
  const suggested = activeNetworkId ? suggestedRealmsFor(activeNetworkId) : [];
  const [showSuggested, setShowSuggested] = useState(false);
  const inSuggested = showSuggested && suggested.length > 0;

  return (
    <div className="island-menu">
      <p className="island-menu__title">{inSuggested ? "Suggested apps" : "Discover"}</p>
      {suggested.length > 0 && (
        // Keep the same button focused as it changes between entry and Back.
        <button
          type="button"
          className="island-menu__action"
          onClick={(event) => {
            event.currentTarget.focus();
            setShowSuggested(!showSuggested);
          }}
        >
          {inSuggested ? "Back to Discover" : "Suggested apps"}
        </button>
      )}
      {inSuggested ? (
        <ul className="island-menu__list island-menu__list--suggested">
          {suggested.map((realm) => (
            <li key={realm.path}>
              <button
                type="button"
                onClick={() => {
                  useIslandPopoverStore.getState().setOpenId(null);
                  openRef(suggestedRealmRef(realm));
                }}
              >
                {realm.label}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <DiscoverActions />
      )}
    </div>
  );
}

function DiscoverActions() {
  const { explorerUrl, chainId } = useSdk().networks.getActive();
  const dedicatedApps = useAvailableDedicatedApps();

  return (
    <>
      {DISCOVER_ITEMS.map((item) => (
        <button
          key={item.id}
          type="button"
          className="island-menu__action"
          onClick={() => focusOrReopen(item.id)}
        >
          {item.emoji} {item.label} →
        </button>
      ))}
      <button
        type="button"
        className="island-menu__action"
        onClick={() => window.open(FAUCET_HUB_URL, "_blank", "noopener,noreferrer")}
      >
        🚰 Faucet ↗
      </button>
      {explorerUrl && (
        <button
          type="button"
          className="island-menu__action"
          onClick={() => openExplorer(explorerUrl)}
        >
          🧭 Explorer →
        </button>
      )}
      <button
        type="button"
        className="island-menu__action"
        onClick={() => window.open(gnoscanUrl(chainId), "_blank", "noopener,noreferrer")}
      >
        🔎 gnoscan ↗
      </button>
      {dedicatedApps.map((app) => (
        <button
          key={app.id}
          type="button"
          className="island-menu__action"
          onClick={() =>
            app.external
              ? window.open(app.url, "_blank", "noopener,noreferrer")
              : openDedicatedApp(app.id)
          }
        >
          {app.icon} {app.label} {app.external ? "↗" : "→"}
        </button>
      ))}
    </>
  );
}
