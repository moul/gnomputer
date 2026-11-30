/**
 * Realms worth opening, as data.
 *
 * Every entry was verified live on mainnet (gnoland-1) on 2026-11-30 by
 * calling vm/qrender on https://rpc.gno.land, the endpoint and query the app
 * itself uses, and getting a non-empty Render("") back. A realm that answered
 * InvalidPkgPathError, NoRenderDeclError or an empty page was left out rather
 * than listed hopefully: a suggestion that opens onto an error teaches the
 * visitor that suggestions are not worth clicking.
 *
 * Left out on purpose, as of that check: r/gnoland/home, r/gnoland/users,
 * r/gnoland/boards, r/gnoland/faucet, r/gnoland/pages and r/gnoland/events do
 * not exist on mainnet; r/moul/demo/hello/v0 and r/moul/demo/wikicoin/v0 have
 * no Render; r/moul/demo/microposts/v0 renders an empty page.
 *
 * The list is per network because a path that resolves on one chain is
 * usually absent on another. Only mainnet has a verified list today. To add a
 * realm, verify it first, then add one line.
 *
 * Same idea as the suggested section of a desktop start menu or a wallet's
 * dapp list: a short curated shelf, not a directory.
 */
export interface SuggestedRealm {
  /** Full package path, `gno.land/r/...`. */
  path: string;
  label: string;
  /** One line: what you will see. No marketing. */
  hint: string;
  /** Where the suggestion came from, kept for whoever extends the list. */
  source: "gno.land" | "gno-contracts";
}

export const SUGGESTED_REALMS: Record<string, readonly SuggestedRealm[]> = {
  mainnet: [
    { path: "gno.land/r/gov/dao", label: "GovDAO", hint: "Live governance proposals and votes.", source: "gno.land" },
    { path: "gno.land/r/gnoland/blog", label: "gno.land blog", hint: "The official blog, stored on chain.", source: "gno.land" },
    { path: "gno.land/r/sys/users", label: "Usernames", hint: "The registry that maps names to addresses.", source: "gno.land" },
    { path: "gno.land/r/gnoland/wugnot", label: "Wrapped GNOT", hint: "GNOT as a GRC20 token.", source: "gno.land" },
    { path: "gno.land/r/gnoland/coins", label: "Coins", hint: "Native coin balances and supply.", source: "gno.land" },
    { path: "gno.land/r/sys/params", label: "Chain parameters", hint: "The settings the chain runs with.", source: "gno.land" },
    { path: "gno.land/r/demo/profile", label: "Profiles", hint: "Public profile fields set by users.", source: "gno.land" },
    { path: "gno.land/r/moul/home", label: "moul's home", hint: "A personal home realm.", source: "gno-contracts" },
    { path: "gno.land/r/moul/blog", label: "moul's blog", hint: "Posts kept on chain.", source: "gno-contracts" },
    { path: "gno.land/r/moul/grant/v0", label: "Grants", hint: "Grant programs and their status.", source: "gno-contracts" },
    { path: "gno.land/r/moul/reactions/v0", label: "Reactions", hint: "Emoji reactions any realm can reuse.", source: "gno-contracts" },
    { path: "gno.land/r/moul/zones/v0", label: "Zones", hint: "Namespaces and who holds them.", source: "gno-contracts" },
    { path: "gno.land/r/moul/gallery/v0", label: "Gallery", hint: "A gallery rendered from chain state.", source: "gno-contracts" },
    { path: "gno.land/r/moul/vesting/v0", label: "Vesting", hint: "Token vesting schedules.", source: "gno-contracts" },
    { path: "gno.land/r/moul/faucet/v1", label: "Faucet", hint: "A community faucet and its rules.", source: "gno-contracts" },
    { path: "gno.land/r/moul/gnopm/registry/v0", label: "gnopm registry", hint: "A package registry for Gno code.", source: "gno-contracts" },
  ],
};

/** The verified suggestions for a network, empty when it has none. */
export function suggestedRealmsFor(networkId: string): readonly SuggestedRealm[] {
  return SUGGESTED_REALMS[networkId] ?? [];
}

/** The shell ref that opens a suggestion in the realm browser. */
export function suggestedRealmRef(realm: SuggestedRealm): string {
  return `gno://_/realm/${realm.path}`;
}
