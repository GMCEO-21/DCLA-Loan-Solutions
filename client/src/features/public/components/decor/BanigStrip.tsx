import { useId } from "react";
import { Box } from "@mui/material";
import { landingColors } from "../../theme/landingColors";
import { drift } from "../../theme/landingMotion";

type BanigStripProps = {
  /** "light" sits under the green band, "dark" closes the footer. */
  variant?: "light" | "dark";
};

const TILE = 32;

const palettes = {
  light: {
    base: landingColors.navy,
    left: landingColors.green,
    right: landingColors.mint,
    leftCore: landingColors.cream,
    rightCore: landingColors.navy,
  },
  dark: {
    base: landingColors.navyDeep,
    left: landingColors.mint,
    right: landingColors.green,
    leftCore: landingColors.navyDeep,
    rightCore: landingColors.cream,
  },
} as const;

/** 16px woven-mat strip of repeating diamonds that slides sideways. */
export default function BanigStrip({ variant = "light" }: BanigStripProps) {
  const patternId = `banig-${useId().replace(/:/g, "")}`;
  const colors = palettes[variant];
  const direction = variant === "light" ? 1 : -1;

  return (
    <Box
      aria-hidden="true"
      data-testid={`banig-strip-${variant}`}
      sx={{ position: "relative", height: 16, overflow: "hidden" }}
    >
      <Box
        component="svg"
        aria-hidden="true"
        focusable="false"
        sx={{
          position: "absolute",
          top: 0,
          left: -TILE,
          width: `calc(100% + ${TILE * 2}px)`,
          height: 16,
          display: "block",
          "--drift-x": `${direction * TILE}px`,
          animation: `${drift} 5s linear infinite`,
        }}
      >
        <defs>
          <pattern
            id={patternId}
            width={TILE}
            height={16}
            patternUnits="userSpaceOnUse"
          >
            <rect width={TILE} height={16} fill={colors.base} />
            <path d="M0 8 L8 0 L16 8 L8 16 Z" fill={colors.left} />
            <path d="M16 8 L24 0 L32 8 L24 16 Z" fill={colors.right} />
            <path d="M5 8 L8 5 L11 8 L8 11 Z" fill={colors.leftCore} />
            <path d="M21 8 L24 5 L27 8 L24 11 Z" fill={colors.rightCore} />
          </pattern>
        </defs>
        <rect width="100%" height={16} fill={`url(#${patternId})`} />
      </Box>
    </Box>
  );
}
