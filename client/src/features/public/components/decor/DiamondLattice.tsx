import { useId } from "react";
import { Box } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { landingAccents, landingColors } from "../../theme/landingColors";
import { drift } from "../../theme/landingMotion";

type DiamondLatticeProps = {
  /** "light" for cream backgrounds, "navy" for the apply block. */
  variant?: "light" | "navy";
  sx?: SxProps<Theme>;
};

const config = {
  light: { tile: 28, duration: 14, dx: 1, dy: 1 },
  navy: { tile: 40, duration: 18, dx: -1, dy: 1 },
} as const;

/** Slowly drifting diamond lattice. Position it with `sx`. */
export default function DiamondLattice({
  variant = "light",
  sx,
}: DiamondLatticeProps) {
  const patternId = `lattice-${useId().replace(/:/g, "")}`;
  const { tile, duration, dx, dy } = config[variant];
  const half = tile / 2;

  return (
    <Box
      aria-hidden="true"
      sx={[
        { position: "absolute", overflow: "hidden", pointerEvents: "none" },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box
        component="svg"
        aria-hidden="true"
        focusable="false"
        sx={{
          position: "absolute",
          top: -tile,
          left: -tile,
          width: `calc(100% + ${tile * 2}px)`,
          height: `calc(100% + ${tile * 2}px)`,
          display: "block",
          "--drift-x": `${dx * tile}px`,
          "--drift-y": `${dy * tile}px`,
          animation: `${drift} ${duration}s linear infinite`,
        }}
      >
        <defs>
          <pattern
            id={patternId}
            width={tile}
            height={tile}
            patternUnits="userSpaceOnUse"
          >
            {variant === "light" ? (
              <>
                <path
                  d={`M${half} 2 L${tile - 2} ${half} L${half} ${tile - 2} L2 ${half} Z`}
                  fill="none"
                  stroke={landingColors.green}
                  strokeWidth={1.5}
                  opacity={0.45}
                />
                <circle
                  cx={half}
                  cy={half}
                  r={2}
                  fill={landingColors.navy}
                  opacity={0.5}
                />
              </>
            ) : (
              <>
                <path
                  d={`M${half} 3 L${tile - 3} ${half} L${half} ${tile - 3} L3 ${half} Z`}
                  fill="none"
                  stroke={landingColors.navyLight}
                  strokeWidth={1.5}
                />
                <path
                  d={`M${half} ${half - 7} L${half + 7} ${half} L${half} ${half + 7} L${half - 7} ${half} Z`}
                  fill={landingAccents.latticeFill}
                />
              </>
            )}
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </Box>
    </Box>
  );
}
