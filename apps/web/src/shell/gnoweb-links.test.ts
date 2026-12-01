import { describe, it, expect } from "vitest";
import {
  gnowebRealmUrl,
  gnowebAddressUrl,
  mygnoscanAddressUrl,
  gnowebTxLink,
  explorerBlockUrl,
  explorerTxUrl,
} from "./gnoweb-links";

describe("explorerBlockUrl", () => {
  it("builds a /block/<height> URL on the explorer", () => {
    expect(explorerBlockUrl("https://gnoscope.com", 427346)).toBe("https://gnoscope.com/block/427346");
  });

  it("does not double the slash when the configured base ends with one", () => {
    // A custom network's explorerUrl is free text that only has to be a URL.
    expect(explorerBlockUrl("https://gnoscope.com/", 1)).toBe("https://gnoscope.com/block/1");
  });
});

describe("explorerTxUrl", () => {
  it("builds a /tx/<hash> URL on the explorer", () => {
    expect(explorerTxUrl("https://gnoscope.com", "abc123")).toBe("https://gnoscope.com/tx/abc123");
  });

  it("escapes the base64 characters a real indexer hash contains", () => {
    // The hash from the indexer fixture: `+` and `=` must survive the trip.
    expect(explorerTxUrl("https://gnoscope.com", "YQ2UFOf2lJotfbBSwSw9NIQjP5pk9tn+Bp0cr8Nl324=")).toBe(
      "https://gnoscope.com/tx/YQ2UFOf2lJotfbBSwSw9NIQjP5pk9tn%2BBp0cr8Nl324%3D"
    );
  });

  it("never lets a slash in the hash become a path separator", () => {
    expect(explorerTxUrl("https://gnoscope.com/", "a/b")).toBe("https://gnoscope.com/tx/a%2Fb");
  });
});

describe("gnowebRealmUrl", () => {
  it("strips the domain segment and joins with the gnoweb base URL", () => {
    expect(gnowebRealmUrl("https://gno.land", "gno.land/r/sys/users")).toBe("https://gno.land/r/sys/users");
  });

  it("appends a colon-suffixed render path when given", () => {
    expect(gnowebRealmUrl("https://topaz.testnets.gno.land", "gno.land/r/gov/dao", "49")).toBe(
      "https://topaz.testnets.gno.land/r/gov/dao:49"
    );
  });

  it("omits the colon suffix entirely when no render path is given", () => {
    expect(gnowebRealmUrl("https://gno.land", "gno.land/r/gov/dao")).toBe("https://gno.land/r/gov/dao");
  });
});

describe("gnowebAddressUrl", () => {
  it("builds a /u/<address> profile URL", () => {
    expect(gnowebAddressUrl("https://gno.land", "g1abc")).toBe("https://gno.land/u/g1abc");
  });
});

describe("mygnoscanAddressUrl", () => {
  it("builds an /address/<address> explorer URL", () => {
    expect(mygnoscanAddressUrl("https://explorer.topaz.testnets.gno.land", "g1abc")).toBe(
      "https://explorer.topaz.testnets.gno.land/address/g1abc"
    );
  });

  it("leaves the URL unscoped, which is what gnoscope.com actually renders", () => {
    // Adding `?network=` here is the obvious next step and it is wrong: the
    // address page renders less with it than without, measured live.
    expect(mygnoscanAddressUrl("https://gnoscope.com", "g1abc")).toBe(
      "https://gnoscope.com/address/g1abc"
    );
  });
});

describe("gnowebTxLink", () => {
  it("builds a $help&func=<name> TxLink with no args", () => {
    expect(gnowebTxLink("https://topaz.testnets.gno.land", "gno.land/r/gnoland/blog", "AddComment")).toBe(
      "https://topaz.testnets.gno.land/r/gnoland/blog$help&func=AddComment"
    );
  });

  it("appends named args by their real Gno parameter name, not positionally", () => {
    const url = gnowebTxLink("https://topaz.testnets.gno.land", "gno.land/r/gnoland/blog", "AdminAddModerator", {
      addr: "g1abcdefg",
    });
    expect(url).toBe(
      "https://topaz.testnets.gno.land/r/gnoland/blog$help&func=AdminAddModerator&addr=g1abcdefg"
    );
  });
});
