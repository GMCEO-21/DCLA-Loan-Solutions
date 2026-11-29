import { landingColors } from "./landingColors";

/** Shared layout values for the landing page (1200px content, 32/20px gutters). */
export const landingContainerSx = {
  maxWidth: 1200,
  mx: "auto",
  px: { xs: 2.5, md: 4 },
} as const;

/** ~96px between sections on desktop. */
export const landingSectionPy = { xs: 8, md: 12 } as const;

/** Bold green inline text link. */
export const inlineLinkSx = {
  fontWeight: 600,
  color: landingColors.green,
  transition: "color 200ms ease",
  "&:hover": { color: landingColors.greenDark },
} as const;
