import { useSdk } from "../sdk-context";
import { useFavoriteActivity } from "../use-favorite-activity";
import { KNOWN_REALMS } from "../known-realms";
import { formatNumber } from "../format-number";
import { toggleFavorite, useFavoriteRealms, useFavorites } from "../shell/favorites-store";
import { CollapsibleSection } from "./collapsible-section";

/** First on the Browser home, above the chain-derived lists.
 *
 * It used to render nothing at all until the first star, on the theory that
 * the toolbar star was where the feature got discovered. It was not: the star
 * only appears once a realm is open, so a new visitor landing on the home had
 * no way to learn favorites existed. Empty now says what they are and how to
 * add one instead of hiding.
 *
 * Still nothing before the stored list has been read, so a returning visitor
 * never sees "no favorites" flash over the ones they already have. */
export function FavoritesSection({ onOpen }: { onOpen: (packagePath: string) => void }) {
  const sdk = useSdk();
  const network = sdk.networks.getActive();
  const { hydrated } = useFavorites();
  const favorites = useFavoriteRealms();
  // Called unconditionally: hooks cannot sit behind the early returns below,
  // and both queries are shared with apps that may already have run them.
  // `scanned` comes from the hook rather than being derived here: the rows and
  // the caption below both need it, and deriving it twice is exactly how they
  // came to contradict each other in production.
  const { byPath, oldestScanned, scanned, indexerConfigured } = useFavoriteActivity();
  if (!hydrated) return null;
  if (favorites.length === 0) {
    return (
      <CollapsibleSection id="favorites" title="★ Favorites">
        <FavoritesEmptyState networkName={network.name} onOpen={onOpen} />
      </CollapsibleSection>
    );
  }

  return (
    <CollapsibleSection id="favorites" title={`★ Favorites (${favorites.length})`}>
      <ul className="realm-browser-home__list">
        {favorites.map((favorite) => (
          <li key={favorite.packagePath}>
            <button type="button" onClick={() => onOpen(favorite.packagePath)}>
              {favorite.label}
              <span className="realm-browser-home__path">
                {favorite.packagePath}
                <FavoriteActivityNote
                  activity={byPath.get(favorite.packagePath)}
                  scanned={scanned}
                />
              </span>
            </button>
            <button
              type="button"
              className="realm-browser-home__unfavorite"
              aria-label={`Remove ${favorite.packagePath} from favorites`}
              title="Remove from favorites"
              onClick={() =>
                void toggleFavorite(sdk, network.id, favorite.packagePath, favorite.label)
              }
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      {/* AUD-047 again: both sources are windowed, so "nothing recent" means
          "not in the blocks we looked at", never "never". Saying how far back
          that reached is the difference between an honest blank and an
          implied claim the data cannot support. */}
      {indexerConfigured ? (
        scanned &&
        oldestScanned !== null && (
          <p className="state-line">
            Activity seen since block #{formatNumber(oldestScanned)}. Anything older is outside
            the window scanned here. Open a realm for its full history.
          </p>
        )
      ) : (
        <p className="state-line">
          {network.name} has no indexer, so there is nothing to report about recent activity on
          these.
        </p>
      )}
    </CollapsibleSection>
  );
}

/** The one staff pick offered as a first realm to open. Editorial, like the
 * rest of KNOWN_REALMS: a readable realm rather than a protocol one. */
const SUGGESTED_REALM = KNOWN_REALMS.find((r) => !r.system);

/** What favorites are, the gesture that adds one, and somewhere to try it.
 *
 * Names the network because favorites are scoped to it: someone who starred
 * realms on another chain should read "none here", not "none at all". */
function FavoritesEmptyState({
  networkName,
  onOpen,
}: {
  networkName: string;
  onOpen: (packagePath: string) => void;
}) {
  return (
    <>
      <p className="state-line">
        No favorites on {networkName} yet. Favorites are realms you keep within reach: they are
        listed here and in the command palette. To add one, open a realm and press the ☆ star
        next to its address.
      </p>
      {SUGGESTED_REALM && (
        <ul className="realm-browser-home__list" aria-label="Suggested realm">
          <li>
            <button type="button" onClick={() => onOpen(SUGGESTED_REALM.packagePath)}>
              Try {SUGGESTED_REALM.label}
              <span className="realm-browser-home__path">{SUGGESTED_REALM.packagePath}</span>
            </button>
          </li>
        </ul>
      )}
    </>
  );
}

/** The one line that turns a bookmark list into a watchlist.
 *
 * Deliberately says the HEIGHT rather than "2 hours ago": a block height is
 * the only honest timestamp for a chain mutation, and the same rule the
 * change badge already follows.
 *
 * Absent, not zeroed, when there is nothing to say. A row reading "0 calls"
 * for a realm whose activity is simply older than the window would be
 * asserting something the scan cannot know. */
function FavoriteActivityNote({
  activity,
  scanned,
}: {
  activity?: { lastHeight: number; callCount: number };
  scanned: boolean;
}) {
  if (!scanned) return null;
  if (!activity) {
    return <span className="realm-browser-home__quiet"> · quiet</span>;
  }
  const calls =
    activity.callCount > 0
      ? `${formatNumber(activity.callCount)} ${activity.callCount === 1 ? "call" : "calls"}`
      : // Reached only via its own events: it was not called directly in the
        // window, which is normal for a library other realms lean on.
        "events";
  return (
    <span className="realm-browser-home__active">
      {" "}
      · active #{formatNumber(activity.lastHeight)} · {calls}
    </span>
  );
}
