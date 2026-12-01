import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { GnomputerSDK } from "@gnomputer/app-sdk";
import { SdkProvider } from "../sdk-context";
import { favoriteUri, useFavoritesStore } from "../shell/favorites-store";
import { KNOWN_REALMS } from "../known-realms";
import { FavoritesSection } from "./favorites-section";

// The activity scan only annotates rows; it has nothing to say about whether
// the section is empty, and its two queries would need a QueryClient here.
vi.mock("../use-favorite-activity", () => ({
  useFavoriteActivity: () => ({
    byPath: new Map(),
    oldestScanned: null,
    scanned: false,
    indexerConfigured: false,
  }),
}));

const list = vi.fn(() => Promise.resolve([]));

function fakeSdk(): GnomputerSDK {
  return {
    favorites: { list, set: () => Promise.resolve() },
    networks: { getActive: () => ({ id: "topaz", name: "Topaz" }) },
  } as unknown as GnomputerSDK;
}

function renderSection(onOpen = vi.fn()) {
  render(
    <SdkProvider overrideSdk={fakeSdk()}>
      <FavoritesSection onOpen={onOpen} />
    </SdkProvider>
  );
  return onOpen;
}

const HOW_TO_ADD = /open a realm and press the ☆ star next to its address/i;

afterEach(() => {
  cleanup();
  list.mockClear();
  useFavoritesStore.setState({ favorites: [], hydrated: false });
});

describe("FavoritesSection empty state", () => {
  it("says what favorites are and how to add one when there are none", () => {
    useFavoritesStore.setState({ favorites: [], hydrated: true });
    renderSection();

    expect(screen.getByRole("heading", { name: "★ Favorites" })).toBeTruthy();
    expect(screen.getByText(HOW_TO_ADD)).toBeTruthy();
    expect(screen.getByText(/No favorites on Topaz yet/)).toBeTruthy();
  });

  it("offers a staff pick to open, and opens it", () => {
    useFavoritesStore.setState({ favorites: [], hydrated: true });
    const onOpen = renderSection();
    const pick = KNOWN_REALMS.find((r) => !r.system)!;

    screen.getByRole("button", { name: new RegExp(`Try ${pick.label}`) }).click();
    expect(onOpen).toHaveBeenCalledWith(pick.packagePath);
  });

  it("disappears as soon as there is one favorite", () => {
    useFavoritesStore.setState({ favorites: [], hydrated: true });
    renderSection();
    expect(screen.getByText(HOW_TO_ADD)).toBeTruthy();

    act(() =>
      useFavoritesStore.getState().apply(
        {
          refUri: favoriteUri("topaz", "gno.land/r/demo/boards"),
          label: "Boards",
          createdAt: "2026-12-01T00:00:00.000Z",
        },
        true
      )
    );

    expect(screen.queryByText(HOW_TO_ADD)).toBeNull();
    expect(screen.queryByRole("list", { name: "Suggested realm" })).toBeNull();
    expect(screen.getByRole("heading", { name: "★ Favorites (1)" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Boards/ })).toBeTruthy();
  });

  it("shows nothing before the stored list has been read", () => {
    // A returning visitor must not see "no favorites" flash over the ones
    // IndexedDB is about to hand back.
    list.mockImplementationOnce(() => new Promise<never[]>(() => {}));
    renderSection();

    expect(screen.queryByText(HOW_TO_ADD)).toBeNull();
    expect(screen.queryByRole("heading", { name: /Favorites/ })).toBeNull();
  });

  it("still explains itself when the only favorites belong to another network", () => {
    useFavoritesStore.setState({
      favorites: [
        {
          refUri: favoriteUri("betanet", "gno.land/r/demo/boards"),
          label: "Boards",
          createdAt: "2026-12-01T00:00:00.000Z",
        },
      ],
      hydrated: true,
    });
    renderSection();

    expect(screen.getByText(/No favorites on Topaz yet/)).toBeTruthy();
  });
});
