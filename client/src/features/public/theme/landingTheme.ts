import { createTheme } from "@mui/material/styles";
import type { Theme } from "@mui/material/styles";
import { landingColors } from "./landingColors";

export const landingBodyFont = '"Public Sans", system-ui, sans-serif';
export const landingHeadingFont = '"Bricolage Grotesque", sans-serif';

/**
 * Nested theme for the public landing page. It extends the app theme so the
 * logged-in system keeps its own typography and component styles.
 */
export function createLandingTheme(outerTheme: Theme): Theme {
  const desktop = outerTheme.breakpoints.up("md");
  const heading = { fontFamily: landingHeadingFont, fontWeight: 700 };
  const body = { fontFamily: landingBodyFont };

  return createTheme(outerTheme, {
    palette: {
      success: {
        main: landingColors.green,
        dark: landingColors.greenDark,
        contrastText: "#ffffff",
      },
      text: { primary: landingColors.ink, secondary: landingColors.muted },
    },
    typography: {
      fontFamily: landingBodyFont,
      h1: {
        ...heading,
        fontSize: "2.5rem",
        lineHeight: 1.08,
        letterSpacing: "-0.02em",
        [desktop]: { fontSize: "3.75rem", lineHeight: 1.04 },
      },
      h2: {
        ...heading,
        fontSize: "1.875rem",
        lineHeight: 1.12,
        letterSpacing: "-0.02em",
        [desktop]: { fontSize: "2.5rem", lineHeight: 1.1 },
      },
      h3: { ...heading, fontSize: "1.25rem", lineHeight: 1.3 },
      h4: { ...heading, fontSize: "1.125rem", lineHeight: 1.35 },
      h5: { ...heading, fontSize: "1.0625rem", lineHeight: 1.4 },
      h6: { ...heading, fontSize: "1rem", lineHeight: 1.4 },
      body1: { ...body, fontSize: "1rem", lineHeight: 1.6 },
      body2: { ...body, fontSize: "0.9375rem", lineHeight: 1.6 },
      subtitle1: body,
      subtitle2: body,
      caption: body,
      overline: body,
      button: { ...body, fontWeight: 600, textTransform: "none" },
    },
    components: {
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            fontWeight: 600,
            textTransform: "none",
            transition:
              "transform 180ms ease, box-shadow 180ms ease, background-color 180ms ease",
            "&:hover": {
              transform: "translateY(-2px)",
              boxShadow: "0 6px 16px rgba(21, 128, 61, 0.25)",
            },
            "&:active": { transform: "translateY(0)" },
            "@media (prefers-reduced-motion: reduce)": {
              "&:hover": { transform: "none" },
            },
          },
        },
      },
    },
  });
}
