import { expect, it } from "vitest";
import { packageName } from "./index.js";

it("skeleton loads", () => {
  expect(packageName).toBe("@readtab/importers");
});
