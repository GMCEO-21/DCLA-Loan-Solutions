import { Box } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { cloudDrift } from "../../theme/landingMotion";
import { cloudPath } from "./decorShapes";

type CloudProps = {
  width: number;
  /** Seconds for one drift pass. */
  duration?: number;
  reverse?: boolean;
  sx?: SxProps<Theme>;
};

export default function Cloud({
  width,
  duration = 40,
  reverse = false,
  sx,
}: CloudProps) {
  return (
    <Box
      aria-hidden="true"
      sx={[
        {
          position: "absolute",
          lineHeight: 0,
          animation: `${cloudDrift} ${duration}s ease-in-out infinite alternate${reverse ? "-reverse" : ""}`,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <svg
        viewBox="0 0 120 50"
        width={width}
        height={Math.round((width * 50) / 120)}
        aria-hidden="true"
        focusable="false"
      >
        <path d={cloudPath} fill="#FFFFFF" />
      </svg>
    </Box>
  );
}
