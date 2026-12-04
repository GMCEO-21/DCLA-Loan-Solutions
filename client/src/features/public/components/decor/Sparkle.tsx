import { Box } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { landingColors } from "../../theme/landingColors";
import { twinkle } from "../../theme/landingMotion";
import { sparklePath } from "./decorShapes";

type SparkleProps = {
  size: number;
  /** Twinkle delay in seconds. */
  delay?: number;
  color?: string;
  sx?: SxProps<Theme>;
};

/** Small four-point star that twinkles. */
export default function Sparkle({
  size,
  delay = 0,
  color = landingColors.gold,
  sx,
}: SparkleProps) {
  return (
    <Box
      component="span"
      aria-hidden="true"
      sx={[
        {
          display: "inline-block",
          position: "absolute",
          width: size,
          height: size,
          lineHeight: 0,
          animation: `${twinkle} 1.8s ease-in-out infinite`,
          animationDelay: `${delay}s`,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <svg
        viewBox="0 0 20 20"
        width="100%"
        height="100%"
        aria-hidden="true"
        focusable="false"
      >
        <path d={sparklePath} fill={color} />
      </svg>
    </Box>
  );
}
