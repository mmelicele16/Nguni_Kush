import { describe, expect, it } from "vitest";
import { validateHeroCarouselInput } from "./validation";

describe("hero carousel input validation", () => {
  it("accepts persisted media identifiers used by neutral development fixtures", () => {
    const result = validateHeroCarouselInput({
      mediaId: "asset-demo-nk-t-shirt",
      title: "Informational slide",
      description: "A local-only draft.",
      destination: "branches",
    });

    expect(result.value?.mediaId).toBe("asset-demo-nk-t-shirt");
  });

  it("rejects malformed media identifiers and leaves existence checks to the data adapter", () => {
    const malformed = validateHeroCarouselInput({ mediaId: "../private", title: "Valid title", description: "", destination: "none" });
    const unresolved = validateHeroCarouselInput({ mediaId: "unknown-image", title: "Valid title", description: "", destination: "none" });

    expect(malformed.value).toBeUndefined();
    expect(malformed.issues).toContainEqual({ field: "mediaId", message: "Choose an available image." });
    // The domain contract accepts a safe opaque identifier. The SQLite adapter
    // verifies that the referenced file is an existing organisation image.
    expect(unresolved.value?.mediaId).toBe("unknown-image");
  });
});
