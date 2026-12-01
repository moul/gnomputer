// gnoweb URL conventions confirmed live: a realm's page lives at the package
// path with the domain segment stripped (gno.land/r/sys/users ->
// /r/sys/users), and a colon suffix selects a sub-render path (used for
// pagination etc, e.g. /r/gov/dao:49). A per-address profile lives at
// /u/<address> (confirmed via curl — 200, not gnoweb's generic error page).
// gnoweb has no confirmed block-detail route, so that's intentionally not
// covered here. Block Explorer instead links out to a network's
// `explorerUrl` (gnoscope) when one is configured, through the explorer
// builders at the bottom of this file.

export function gnowebRealmUrl(gnowebUrl: string, packagePath: string, renderPath?: string): string {
  const pathAfterDomain = packagePath.replace(/^[^/]+\//, "");
  const suffix = renderPath ? `:${renderPath}` : "";
  return `${gnowebUrl}/${pathAfterDomain}${suffix}`;
}

export function gnowebAddressUrl(gnowebUrl: string, address: string): string {
  return `${gnowebUrl}/u/${address}`;
}

// GnoConnect's "TxLink" convention (docs.gno.land/resources/gnoconnect) —
// $help selects the Actions tab's function-call form, &func=<Name> jumps
// straight to that function (confirmed live: the page's own function list
// narrows to just the one named), and any further &<param>=<value> pairs
// pre-fill that function's inputs by their real Gno parameter name (NOT
// positional arg1/arg2 — confirmed live: arg1= is silently ignored, but a
// param named after the function's actual argument, e.g. &addr=g1..., does
// populate it, verified by reading the resulting gnokey command's -args).
export function gnowebTxLink(
  gnowebUrl: string,
  packagePath: string,
  func: string,
  args: Record<string, string> = {},
): string {
  const pathAfterDomain = packagePath.replace(/^[^/]+\//, "");
  const params = new URLSearchParams({ func, ...args });
  return `${gnowebUrl}/${pathAfterDomain}$help&${params.toString()}`;
}

/** The explorer's address page (gnoscope, formerly mygnoscan).
 *
 * Deliberately unscoped. gnoscope.com serves several chains from one origin,
 * so scoping this with the `?network=` its HTTP API documents is the obvious
 * next step, and it makes the page worse: measured in a browser, the address
 * page renders strictly less with the parameter than without it. Confirm
 * against the real site before adding it back. */
export function mygnoscanAddressUrl(explorerUrl: string, address: string): string {
  return `${explorerUrl}/address/${address}`;
}

// gnoscope's routes for one block and one transaction, checked against
// gnoscope.com: /block/<height> and /tx/<hash> are server-rendered with their
// own titles ("block 1 on gnoscope", "tx <hash> on gnoscope"), while
// /blocks/, /txs/ and /transaction/ fall through to the generic home page.
// Unscoped, for the same reason as the address page above.

function explorerBase(explorerUrl: string): string {
  return explorerUrl.replace(/\/+$/, "");
}

/** The explorer's page for one block. */
export function explorerBlockUrl(explorerUrl: string, height: number): string {
  return `${explorerBase(explorerUrl)}/block/${height}`;
}

/** The explorer's page for one transaction. The indexer hands hashes out as
 * standard base64, so `+`, `/` and `=` are escaped: a raw `/` would split the
 * path and a raw `+` can be read back as a space. */
export function explorerTxUrl(explorerUrl: string, hash: string): string {
  return `${explorerBase(explorerUrl)}/tx/${encodeURIComponent(hash)}`;
}
