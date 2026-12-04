import { Box } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { landingAccents, landingColors } from "../../theme/landingColors";
import { twinkle } from "../../theme/landingMotion";

type ChristmasLightsProps = {
  /** "navbar" hangs below the header, "apply" runs along the navy block. */
  variant: "navbar" | "apply";
  sx?: SxProps<Theme>;
};

const navbarColors = [
  landingColors.gold,
  landingColors.green,
  landingColors.xmasRed,
  landingColors.mint,
  landingColors.navyLight,
];
const applyColors = [
  landingColors.gold,
  landingColors.mint,
  landingColors.xmasRed,
  landingAccents.white,
  landingColors.green,
];
const applyDrops = [17.3, 23.3, 8.2, 23.2, 17.6];

const strings = {
  navbar: {
    width: 1440,
    height: 34,
    wire: "M0 4 Q 90 22 180 4 T 360 4 T 540 4 T 720 4 T 900 4 T 1080 4 T 1260 4 T 1440 4",
    wireColor: landingColors.navy,
    wireWidth: 1.5,
    rx: 4.5,
    ry: 7,
    bulbs: Array.from({ length: 24 }, (_, index) => ({
      cx: 30 + index * 60,
      cy: index % 3 === 1 ? 29 : 20,
      fill: navbarColors[index % navbarColors.length],
      delay: (index % 5) * 0.35,
    })),
  },
  apply: {
    width: 1100,
    height: 30,
    wire: "M0 2 Q 68 20 137 2 T 275 2 T 412 2 T 550 2 T 687 2 T 825 2 T 962 2 T 1100 2",
    wireColor: landingAccents.lightsWire,
    wireWidth: 1.2,
    rx: 4,
    ry: 6.5,
    bulbs: Array.from({ length: 20 }, (_, index) => ({
      cx: 27 + index * 55,
      cy: applyDrops[index % applyDrops.length],
      fill: applyColors[index % applyColors.length],
      delay: (index % 5) * 0.4,
    })),
  },
};

/** A string of colored bulbs that twinkle. */
export default function ChristmasLights({ variant, sx }: ChristmasLightsProps) {
  const config = strings[variant];

  return (
    <Box
      aria-hidden="true"
      data-testid={`christmas-lights-${variant}`}
      sx={[
        {
          lineHeight: 0,
          pointerEvents: "none",
          "& .bulb": { animation: `${twinkle} 1.8s ease-in-out infinite` },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <svg
        viewBox={`0 0 ${config.width} ${config.height}`}
        preserveAspectRatio="none"
        width="100%"
        height={config.height}
        aria-hidden="true"
        focusable="false"
        style={{ display: "block" }}
      >
        <path
          d={config.wire}
          fill="none"
          stroke={config.wireColor}
          strokeWidth={config.wireWidth}
        />
        {config.bulbs.map((bulb) => (
          <ellipse
            key={bulb.cx}
            className="bulb"
            cx={bulb.cx}
            cy={bulb.cy}
            rx={config.rx}
            ry={config.ry}
            fill={bulb.fill}
            style={{ animationDelay: `${bulb.delay}s` }}
          />
        ))}
      </svg>
    </Box>
  );
}
