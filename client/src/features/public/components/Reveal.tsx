import { Box } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import type { ElementType, ReactNode } from "react";
import { easeOut, easePop } from "../theme/landingMotion";
import { useRevealOnce } from "../utils/useRevealOnce";

export type RevealVariant = "up" | "left" | "right" | "pop";

type RevealProps = {
  children: ReactNode;
  /** Delay before the reveal starts, in milliseconds. */
  delay?: number;
  variant?: RevealVariant;
  component?: ElementType;
  sx?: SxProps<Theme>;
};

const hiddenTransform: Record<RevealVariant, string> = {
  up: "translateY(18px)",
  left: "translateX(-36px)",
  right: "translateX(36px)",
  pop: "scale(0.4)",
};

const timing: Record<RevealVariant, string> = {
  up: `750ms ${easeOut}`,
  left: `850ms ${easeOut}`,
  right: `850ms ${easeOut}`,
  pop: `500ms ${easePop}`,
};

export default function Reveal({
  children,
  delay = 0,
  variant = "up",
  component = "div",
  sx,
}: RevealProps) {
  const { ref, visible, reducedMotion } = useRevealOnce<HTMLElement>();
  const shown = visible || reducedMotion;

  return (
    <Box
      ref={ref}
      component={component}
      data-reveal={shown ? "shown" : "hidden"}
      sx={[
        {
          opacity: shown ? 1 : 0,
          transform: shown ? "none" : hiddenTransform[variant],
          transition: reducedMotion
            ? "none"
            : `opacity ${timing[variant]} ${delay}ms, transform ${timing[variant]} ${delay}ms`,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Box>
  );
}
