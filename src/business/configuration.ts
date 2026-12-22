import type { BusinessConfiguration } from "./types";
import { DEFAULT_POS_LAYOUT_ID } from "../layouts/types";

/** Returns an independent configuration; persistence comes in Phase 2B. */
export function createDefaultBusinessConfiguration(): BusinessConfiguration {
  return {
    templateVersion: 1,
    layoutId: DEFAULT_POS_LAYOUT_ID,
    appearance: { mode: "light", preset: "forest" },
  };
}
