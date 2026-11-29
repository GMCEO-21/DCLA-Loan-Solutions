import { Box } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { landingAccents } from "../../theme/landingColors";
import { swing } from "../../theme/landingMotion";
import { parolInnerStar, parolStar } from "./decorShapes";

type ParolProps = {
  /** Rendered width in px (height is 1.5×). */
  size: number;
  star: string;
  inner: string;
  tails: string;
  centerTail: string;
  stringColor?: string;
  /** Seconds for one swing. */
  swingDuration?: number;
  reverse?: boolean;
  sx?: SxProps<Theme>;
};

/** Hanging Filipino star lantern that swings gently. */
export default function Parol({
  size,
  star,
  inner,
  tails,
  centerTail,
  stringColor = "#5B6172",
  swingDuration = 4.5,
  reverse = false,
  sx,
}: ParolProps) {
  return (
    <Box
      aria-hidden="true"
      data-testid="parol"
      sx={[
        {
          position: "absolute",
          top: 0,
          width: size,
          height: size * 1.5,
          transformOrigin: "50% 0",
          animation: `${swing} ${swingDuration}s ease-in-out infinite${reverse ? " reverse" : ""}`,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <svg
        viewBox="0 0 100 150"
        width="100%"
        height="100%"
        aria-hidden="true"
        focusable="false"
      >
        <line x1="50" y1="0" x2="50" y2="14" stroke={stringColor} strokeWidth="1.5" />
        <path d="M38 82 Q30 112 24 146" fill="none" stroke={tails} strokeWidth="5" strokeLinecap="round" />
        <path d="M62 82 Q70 112 76 146" fill="none" stroke={tails} strokeWidth="5" strokeLinecap="round" />
        <path d="M50 84 L50 140" fill="none" stroke={centerTail} strokeWidth="4" strokeLinecap="round" />
        <polygon points={parolStar} fill={star} stroke="#FFFFFF" strokeWidth="2" strokeLinejoin="round" />
        <polygon points={parolInnerStar} fill={inner} />
        <circle cx="50" cy="54" r="7" fill={landingAccents.parolGlow} />
      </svg>
    </Box>
  );
}
