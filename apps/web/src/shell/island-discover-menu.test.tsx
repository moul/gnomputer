import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { InvalidPkgPathError, type GnomputerSDK } from "@gnomputer/app-sdk";
import { SdkProvider } from "../sdk-context";
import { useShellStore } from "../store";
import { IslandDiscoverMenu } from "./island-discover-menu";
import { openRef } from "./open-ref";

vi.mock("./open-ref", () => ({ focusOrReopen: vi.fn(), openRef: vi.fn() }));

vi.mock("./dedicated-apps", () => ({
  DEDICATED_APPS: [
    { id: "kourt", label: "Kourt", icon: "⚖️", pkgPath: "gno.land/r/court", url: "https://kourt.example" },
  ],
}));

const openDedicatedApp = vi.fn();
vi.mock("./open-dedicated-app", () => ({ openDedicatedApp: (id: string) => openDedicatedApp(id) }));

let queryFile: (path: string) => Promise<unknown>;
let queryFileCalls: number;
let client: QueryClient;

function fakeSdk(): GnomputerSDK {
  return {
    networks: {
      getActive: () => ({
        id: "mainnet",
        name: "Mainnet",
        chainId: "gnoland-1",
        rpcUrl: "https://rpc.example",
        environment: "mainnet",
        persistence: "persistent",
        trust: "official",
        capabilities: [],
      }),
    },
    rpc: {
      queryFile: (path: string) => {
        queryFileCalls++;
        return queryFile(path);
      },
    },
  } as unknown as GnomputerSDK;
}

function renderMenu() {
  return render(
    <QueryClientProvider client={client}>
      <SdkProvider overrideSdk={fakeSdk()}>
        <IslandDiscoverMenu />
      </SdkProvider>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  openDedicatedApp.mockClear();
  vi.mocked(openRef).mockClear();
  useShellStore.setState({ activeNetworkId: "mainnet", networkHydrated: true });
  queryFileCalls = 0;
});

afterEach(() => {
  cleanup();
  const { activeNetworkId, networkHydrated } = useShellStore.getInitialState();
  useShellStore.setState({ activeNetworkId, networkHydrated });
});

describe("IslandDiscoverMenu", () => {
  it("waits for network hydration before showing suggestions", () => {
    queryFile = async () => "source";
    useShellStore.setState({ networkHydrated: false });
    renderMenu();
    expect(screen.queryByRole("button", { name: "Suggested apps" })).toBeNull();
    act(() => useShellStore.setState({ networkHydrated: true }));
    expect(screen.getByRole("button", { name: "Suggested apps" })).toBeTruthy();
  });

  it("keeps focus on Back and the entry, and opens a suggestion as a Browser realm", () => {
    queryFile = async () => "source";
    renderMenu();

    const entry = screen.getByRole("button", { name: "Suggested apps" });
    fireEvent.click(entry);
    const back = screen.getByRole("button", { name: "Back to Discover" });
    expect(document.activeElement).toBe(back);
    fireEvent.click(back);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Suggested apps" }));
    fireEvent.click(entry);
    fireEvent.click(screen.getByRole("button", { name: "GovDAO" }));
    expect(openRef).toHaveBeenCalledWith("gno://_/realm/gno.land/r/gov/dao");
  });

  it("returns to the existing actions if the active network has no suggestions", () => {
    queryFile = async () => "source";
    renderMenu();
    fireEvent.click(screen.getByRole("button", { name: "Suggested apps" }));
    expect(screen.getByRole("button", { name: "GovDAO" })).toBeTruthy();

    act(() => useShellStore.setState({ activeNetworkId: "gnodev" }));
    expect(screen.queryByRole("button", { name: "Suggested apps" })).toBeNull();
    expect(screen.queryByRole("button", { name: "GovDAO" })).toBeNull();
    expect(screen.getByRole("button", { name: /Users/ })).toBeTruthy();
  });

  it("does not show a dedicated app's entry while its realm check is pending", () => {
    queryFile = () => new Promise(() => {});
    renderMenu();
    expect(screen.queryByRole("button", { name: /Kourt/ })).toBeNull();
  });

  it("shows a dedicated app's entry once its realm is confirmed on the active network", async () => {
    queryFile = async () => "source";
    renderMenu();

    const button = await screen.findByRole("button", { name: /Kourt/ });
    button.click();
    expect(openDedicatedApp).toHaveBeenCalledWith("kourt");
  });

  it("never shows a dedicated app's entry when the realm does not exist on this chain", async () => {
    queryFile = async () => {
      throw new InvalidPkgPathError();
    };
    renderMenu();

    // Wait for the query to actually resolve to "confirmed absent" before
    // asserting the button is gone — otherwise a "not shown yet" pass could
    // just mean "still pending", which is a different, weaker guarantee.
    await waitFor(() =>
      expect(client.getQueryData(["dedicated-app-exists", "mainnet", "gno.land/r/court"])).toBe(
        false
      )
    );
    expect(queryFileCalls).toBe(1);
    expect(screen.queryByRole("button", { name: /Kourt/ })).toBeNull();
  });
});
