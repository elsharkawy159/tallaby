/**
 * Drawn edges between coloured bands (F-179): the pattern a flagship theme
 * ends a band with, instead of one more straight line. Each returns the CSS
 * declarations of an empty, full-width box (`aria-hidden`); `ink` is the
 * colour of the teeth, the box itself is transparent, so the next band's
 * colour shows through. Even patterns, so they read the same in both
 * directions. No images, no motion.
 */
export const EDGE_SHAPES = ["none", "checker", "scallop", "zigzag", "dashes"] as const;
export type EdgeShape = (typeof EDGE_SHAPES)[number];

const LABELS: Record<EdgeShape, [string, string]> = {
  none: ["خط مستقيم", "Straight"],
  checker: ["مربعات", "Checkerboard"],
  scallop: ["أقواس", "Scallops"],
  zigzag: ["متعرج", "Zigzag"],
  dashes: ["شرطات", "Dashes"],
};
export const edgeOptions = EDGE_SHAPES.map((value) => ({ value, label: { ar: LABELS[value][0], en: LABELS[value][1] } }));

/** The declarations of an edge box `size` px tall whose teeth hang down from the band above it. */
export function edge(shape: EdgeShape, ink: string, size = 24): string {
  const half = size / 2;
  switch (shape) {
    case "checker":
      return `block-size: ${size}px; background: repeating-conic-gradient(${ink} 0 25%, transparent 0 50%) center top / ${size}px ${size}px repeat-x;`;
    case "scallop":
      return `block-size: ${half}px; background: radial-gradient(circle at 50% 0, ${ink} ${half - 1}px, transparent ${half}px) center top / ${size}px ${half}px repeat-x;`;
    case "zigzag":
      return `block-size: ${half}px; background: conic-gradient(from -45deg at 50% 100%, ${ink} 90deg, transparent 0) center top / ${size}px ${half}px repeat-x; transform: scaleY(-1);`;
    case "dashes":
      return `block-size: ${Math.max(3, Math.round(size / 6))}px; background: repeating-linear-gradient(90deg, ${ink} 0 ${size}px, transparent 0 ${size * 1.75}px);`;
    default:
      return "display: none;";
  }
}

/** One rule per shape for a runtime setting: `.x__edge--checker { … }`. */
export const edgeCss = (selector: string, ink: string, size = 24): string =>
  EDGE_SHAPES.map((shape) => `${selector}--${shape} { ${edge(shape, ink, size)} }`).join("\n");
