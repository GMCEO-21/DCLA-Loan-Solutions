import { landingAccents, landingColors } from "../../theme/landingColors";

/**
 * Builds a smooth ridge from heights sampled every `step` px. Each segment
 * uses horizontal tangents, so the hills roll instead of zig-zagging.
 */
export function smoothRidgePath(
  heights: readonly number[],
  { width = 1440, height = 170 }: { width?: number; height?: number } = {},
): string {
  const step = width / (heights.length - 1);
  const handle = step / 3;
  const segments = heights.slice(1).map((y, index) => {
    const x0 = index * step;
    const x1 = x0 + step;
    const y0 = heights[index];
    return `C ${x0 + handle} ${y0}, ${x1 - handle} ${y}, ${x1} ${y}`;
  });

  return `M0 ${height} L0 ${heights[0]} ${segments.join(" ")} L${width} ${height} Z`;
}

const midHillPeriod = [
  106.5, 101.8, 89.6, 81.2, 63.4, 51.9, 66.0, 80.9, 83.8, 91.7, 95.4, 87.3,
  92.5,
];

/** Rolling hill layers, back to front (heights at x = 0, 40, … 1440). */
export const hillLayers = [
  {
    fill: landingAccents.hillBack,
    heights: [
      73.1, 73.4, 59.1, 55.6, 61.3, 59.5, 56.8, 61.9, 57.3, 33.1, 13.3, 14.8,
      23.0, 30.1, 47.8, 68.7, 69.8, 56.7, 54.9, 62.4, 62.2, 60.7, 66.3, 61.5,
      36.5, 15.3, 15.1, 21.5, 27.1, 43.7, 64.3, 65.7, 53.6, 53.3, 62.6, 64.2,
      64.0,
    ],
  },
  {
    fill: landingAccents.hillMid,
    heights: Array.from(
      { length: 37 },
      (_, index) => midHillPeriod[index % midHillPeriod.length],
    ),
  },
  {
    fill: landingAccents.hillNear,
    heights: [
      134.5, 131.8, 121.7, 115.7, 119.7, 124.4, 120.8, 113.7, 110.1, 106.5,
      98.0, 91.3, 97.1, 111.6, 121.8, 124.2, 126.5, 130.3, 128.6, 120.9, 118.0,
      124.4, 129.7, 124.8, 115.2, 109.3, 104.7, 96.6, 91.2, 98.1, 112.6, 121.3,
      121.5, 122.0, 125.6, 125.5, 120.8,
    ],
  },
  {
    fill: landingColors.green,
    heights: [
      155.9, 155.6, 153.8, 151.4, 149.2, 148.0, 148.0, 148.8, 149.6, 149.6,
      148.2, 145.3, 141.4, 137.3, 134.3, 133.2, 134.4, 137.7, 142.3, 147.0,
      150.8, 153.0, 153.3, 152.2, 150.6, 149.3, 149.0, 149.9, 151.3, 152.7,
      152.9, 151.5, 148.4, 143.9, 139.2, 135.3, 133.3,
    ],
  },
] as const;

/** Pine silhouettes standing on the third hill layer. */
export const pineTrees = [
  "M150 96.1 L159.0 110.4 L154.9 110.4 L160.8 122.1 L139.2 122.1 L145.1 110.4 L141.0 110.4 Z",
  "M176 105.5 L183.2 116.9 L180.0 116.9 L184.6 126.3 L167.4 126.3 L172.0 116.9 L168.8 116.9 Z",
  "M198 98.4 L208.3 114.9 L203.7 114.9 L210.4 128.3 L185.6 128.3 L192.3 114.9 L187.7 114.9 Z",
  "M610 105.1 L618.1 118.0 L614.5 118.0 L619.7 128.5 L600.3 128.5 L605.5 118.0 L601.9 118.0 Z",
  "M632 98.6 L642.8 115.8 L637.9 115.8 L645.0 129.8 L619.0 129.8 L626.1 115.8 L621.2 115.8 Z",
  "M1010 86.4 L1019.0 100.7 L1015.0 100.7 L1020.8 112.4 L999.2 112.4 L1005.0 100.7 L1001.0 100.7 Z",
  "M1034 87.5 L1041.7 99.7 L1038.2 99.7 L1043.2 109.6 L1024.8 109.6 L1029.8 99.7 L1026.3 99.7 Z",
  "M1290 96.7 L1299.9 112.4 L1295.4 112.4 L1301.9 125.3 L1278.1 125.3 L1284.6 112.4 L1280.1 112.4 Z",
  "M1312 102.2 L1320.1 115.0 L1316.5 115.0 L1321.7 125.6 L1302.3 125.6 L1307.5 115.0 L1303.9 115.0 Z",
  "M1336 100.1 L1345.5 115.1 L1341.2 115.1 L1347.3 127.4 L1324.7 127.4 L1330.8 115.1 L1326.5 115.1 Z",
] as const;

export const hillClouds = [
  { left: "14%", top: 8, width: 110, opacity: 0.95, duration: 38, reverse: false },
  { left: "62%", top: 34, width: 76, opacity: 0.9, duration: 52, reverse: true },
  { left: "84%", top: 2, width: 58, opacity: 0.8, duration: 38, reverse: false },
] as const;

/** Navy dusk ridges above the footer, back to front. */
export const duskLayers = [
  {
    fill: landingColors.navyLight,
    d: "M0 130 L0 64 L140 36 L300 60 L460 10 L600 52 L760 28 L920 58 L1080 18 L1240 54 L1440 30 L1440 130 Z",
  },
  {
    fill: landingColors.navy,
    d: "M0 130 L0 90 L180 66 L360 92 L560 58 L740 88 L940 64 L1140 92 L1320 70 L1440 84 L1440 130 Z",
  },
  {
    fill: landingColors.navyDeep,
    d: "M0 130 L0 112 L240 98 L480 116 L720 96 L960 114 L1200 98 L1440 110 L1440 130 Z",
  },
] as const;

/** Warm house lights on the dusk ridges (Christmas only). */
export const duskLights = [
  [90, 70], [210, 58], [330, 64], [470, 40], [520, 52], [660, 62], [800, 50],
  [870, 60], [1010, 46], [1100, 38], [1190, 60], [1320, 52], [1390, 40],
  [260, 96], [610, 84], [990, 90], [1260, 92], [150, 100],
] as const;

/** Five-point parol star with an inner star, in a 100×150 viewBox. */
export const parolStar =
  "50.0,14.0 60.0,40.2 88.0,41.6 66.2,59.3 73.5,86.4 50.0,71.0 26.5,86.4 33.8,59.3 12.0,41.6 40.0,40.2";
export const parolInnerStar =
  "50.0,32.0 55.9,45.9 70.9,47.2 59.5,57.1 62.9,71.8 50.0,64.0 37.1,71.8 40.5,57.1 29.1,47.2 44.1,45.9";

export const cloudPath =
  "M22 46 C8 46 4 30 18 26 C16 12 34 6 44 16 C50 2 76 2 80 18 C94 12 110 22 104 34 C116 36 114 46 102 46 Z";

export const sparklePath =
  "M10 0 C11 7 13 9 20 10 C13 11 11 13 10 20 C9 13 7 11 0 10 C7 9 9 7 10 0 Z";
