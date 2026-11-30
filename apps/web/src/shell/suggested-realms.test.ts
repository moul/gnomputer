import { describe, expect, it } from "vitest";
// The web app does not depend on @gnomputer/networks, so the ids are listed
// here; keep them in step with packages/networks/src/default-networks.ts.
const NETWORK_IDS = ["mainnet", "pearl", "staging", "gnodev"];
import { SUGGESTED_REALMS, suggestedRealmRef, suggestedRealmsFor } from "./suggested-realms";

// The list is hand-curated data, so the failures worth a test are the silent
// ones: a duplicate shows the same realm twice, a malformed path opens onto an
// error, and a list keyed by a network id that does not exist is never shown.
describe("SUGGESTED_REALMS", () => {
  it("keys every list by a real network id", () => {
    const ids = NETWORK_IDS;
    for (const key of Object.keys(SUGGESTED_REALMS)) {
      expect(ids, key).toContain(key);
    }
  });

  it("lists each realm once per network", () => {
    for (const [network, realms] of Object.entries(SUGGESTED_REALMS)) {
      const paths = realms.map((r) => r.path);
      expect(new Set(paths).size, network).toBe(paths.length);
    }
  });

  it("uses realm paths, not package or user-facing URLs", () => {
    for (const realms of Object.values(SUGGESTED_REALMS)) {
      for (const realm of realms) {
        expect(realm.path).toMatch(/^gno\.land\/r\/[a-z0-9_]+(\/[a-z0-9_]+)+$/);
      }
    }
  });

  it("gives every realm a label and a one-line hint without em dashes", () => {
    for (const realms of Object.values(SUGGESTED_REALMS)) {
      for (const realm of realms) {
        expect(realm.label.trim(), realm.path).not.toBe("");
        expect(realm.hint.trim(), realm.path).not.toBe("");
        expect(realm.hint, realm.path).not.toContain("\n");
        expect(`${realm.label}${realm.hint}`, realm.path).not.toContain("—");
      }
    }
  });
});

describe("suggestedRealmsFor", () => {
  it("returns the mainnet list on mainnet", () => {
    expect(suggestedRealmsFor("mainnet").length).toBeGreaterThan(0);
  });

  it("returns nothing for a network without a verified list", () => {
    expect(suggestedRealmsFor("gnodev")).toEqual([]);
    expect(suggestedRealmsFor("no-such-network")).toEqual([]);
  });
});

describe("suggestedRealmRef", () => {
  it("opens the realm in the realm browser", () => {
    const realm = suggestedRealmsFor("mainnet")[0]!;
    expect(suggestedRealmRef(realm)).toBe(`gno://_/realm/${realm.path}`);
  });
});
