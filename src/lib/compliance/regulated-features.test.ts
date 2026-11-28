import { describe, expect, it } from "vitest";
import {
  isRegulatedFeatureEnabled,
  regulatedFeatureLabels,
} from "./regulated-features";

describe("regulated commercial feature gates", () => {
  it("fails closed for every registered capability", () => {
    for (const feature of Object.keys(regulatedFeatureLabels) as Array<
      keyof typeof regulatedFeatureLabels
    >) {
      expect(isRegulatedFeatureEnabled(feature), feature).toBe(false);
    }
  });
});
