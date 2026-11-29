import { useState } from "react";
import { Box } from "@mui/material";
import { ThemeProvider } from "@mui/material/styles";
import LandingNavbar from "../components/LandingNavbar";
import HeroSection from "../components/HeroSection";
import MountainFactsSection from "../components/MountainFactsSection";
import LoanServicesSection from "../components/LoanServicesSection";
import AboutSection from "../components/AboutSection";
import ActivityGallerySection from "../components/ActivityGallerySection";
import HowToApplySection from "../components/HowToApplySection";
import FaqSection from "../components/FaqSection";
import LandingFooter from "../components/LandingFooter";
import { seasonalGreetings } from "../data/landingContent";
import { landingColors } from "../theme/landingColors";
import { createLandingTheme } from "../theme/landingTheme";
import { isChristmasSeason } from "../utils/season";

export default function LandingPage() {
  const [christmas] = useState(() => isChristmasSeason());

  return (
    <ThemeProvider theme={createLandingTheme}>
      <Box
        data-season={christmas ? "christmas" : "regular"}
        sx={{
          bgcolor: landingColors.cream,
          color: landingColors.ink,
          typography: "body1",
          minHeight: "100vh",
          overflowX: "clip",
          "& section, & footer": { scrollMarginTop: { xs: 72, md: 80 } },
          "& a:focus-visible": {
            outline: `3px solid ${landingColors.green}`,
            outlineOffset: 3,
            borderRadius: "4px",
          },
          "@media (prefers-reduced-motion: reduce)": {
            "& *, & *::before, & *::after": {
              animation: "none !important",
              transition: "none !important",
            },
          },
        }}
      >
        {christmas && (
          <Box
            sx={{
              bgcolor: landingColors.green,
              color: "#FFFFFF",
              textAlign: "center",
              fontSize: 14,
              fontWeight: 700,
              px: 2,
              py: 1.1,
            }}
          >
            {seasonalGreetings.bar}
          </Box>
        )}
        <LandingNavbar christmas={christmas} />
        <Box component="main">
          <HeroSection christmas={christmas} />
          <MountainFactsSection />
          <LoanServicesSection />
          <AboutSection />
          <ActivityGallerySection />
          <HowToApplySection christmas={christmas} />
          <FaqSection />
        </Box>
        <LandingFooter christmas={christmas} />
      </Box>
    </ThemeProvider>
  );
}
