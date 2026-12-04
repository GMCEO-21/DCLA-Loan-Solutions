import { landingColors } from "../../theme/landingColors";

const { xmasRed, gold, green, mint, navy } = landingColors;

/** Hero parols: two large and two small, each at its own swing speed. */
export const heroParols = [
  { side: "left", offset: "2.5%", size: 74, swingDuration: 4.5, reverse: false, star: xmasRed, inner: gold, tails: gold, centerTail: gold },
  { side: "left", offset: "8%", size: 46, swingDuration: 3.6, reverse: true, star: green, inner: mint, tails: xmasRed, centerTail: mint },
  { side: "right", offset: "7.5%", size: 46, swingDuration: 4.1, reverse: true, star: gold, inner: xmasRed, tails: green, centerTail: xmasRed },
  { side: "right", offset: "2%", size: 74, swingDuration: 5.2, reverse: false, star: navy, inner: gold, tails: xmasRed, centerTail: gold },
] as const;

/** Gold sparkles around the hero edges. */
export const heroSparkles = [
  { side: "left", offset: "5%", top: 150, size: 14 },
  { side: "left", offset: "1.5%", top: 260, size: 10 },
  { side: "left", offset: "6%", top: 380, size: 16 },
  { side: "left", offset: "2.5%", top: 520, size: 11 },
  { side: "right", offset: "5%", top: 140, size: 12 },
  { side: "right", offset: "1.5%", top: 280, size: 16 },
  { side: "right", offset: "4.5%", top: 420, size: 10 },
  { side: "right", offset: "2%", top: 560, size: 13 },
  { side: "left", offset: "38%", top: 24, size: 10 },
  { side: "left", offset: "52%", top: 40, size: 8 },
] as const;

/** Parols in the corner of the navy apply block. */
export const applyParols = [
  { right: 64, size: 60, swingDuration: 4.5, reverse: false, star: gold, inner: xmasRed, tails: mint, centerTail: xmasRed },
  { right: 150, size: 40, swingDuration: 3.6, reverse: true, star: xmasRed, inner: gold, tails: gold, centerTail: gold },
] as const;
