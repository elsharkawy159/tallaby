/**
 * Categories as round tiles on a rail: on a phone it scrolls sideways and each
 * tile snaps to the start edge (the next one peeks, so it reads as scrollable);
 * from 700px (a tablet) the tiles share one centred row, each up to 200px,
 * and wrap only when there are too many to stay readable. No JavaScript.
 *
 * Since F-146f it is the category grid with `layout: rail`, `shape: circle`
 * and eight categories by default: one composed file for both (kept for call
 * sites).
 */
import type { KitSection } from "../compose";
import { collectionGrid } from "./collection-grid";

export function collectionRail(): KitSection {
  return collectionGrid({ layout: "rail", shape: "circle", count: 8 });
}
