import { Box, Button, Typography } from "@mui/material";
import { heroContent } from "../data/landingContent";
import { landingColors } from "../theme/landingColors";
import { landingContainerSx } from "../theme/landingLayout";
import { drawStroke, easeOut, riseIn } from "../theme/landingMotion";
import HeroContactCard from "./HeroContactCard";
import DiamondLattice from "./decor/DiamondLattice";
import Parol from "./decor/Parol";
import Sparkle from "./decor/Sparkle";
import { heroParols, heroSparkles } from "./decor/christmasDecor";

type HeroSectionProps = { christmas?: boolean };

const rise = (delayMs: number) => ({
  animation: `${riseIn} 800ms ${easeOut} ${delayMs}ms both`,
});

function HeroChristmasDecor() {
  return (
    <Box
      aria-hidden="true"
      data-testid="hero-christmas-decor"
      sx={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex: 0,
        "@media (max-width: 1099.95px)": { display: "none" },
      }}
    >
      {heroSparkles.map((sparkle, index) => (
        <Sparkle
          key={`${sparkle.side}-${sparkle.offset}-${sparkle.top}`}
          size={sparkle.size}
          delay={index * 0.27}
          sx={{ top: sparkle.top, [sparkle.side]: sparkle.offset }}
        />
      ))}
      {heroParols.map((parol) => (
        <Parol
          key={`${parol.side}-${parol.offset}`}
          size={parol.size}
          star={parol.star}
          inner={parol.inner}
          tails={parol.tails}
          centerTail={parol.centerTail}
          swingDuration={parol.swingDuration}
          reverse={parol.reverse}
          sx={{ [parol.side]: parol.offset }}
        />
      ))}
    </Box>
  );
}

export default function HeroSection({ christmas = false }: HeroSectionProps) {
  return (
    <Box component="section" id="home" sx={{ position: "relative" }}>
      {christmas && <HeroChristmasDecor />}

      <Box
        sx={{
          ...landingContainerSx,
          position: "relative",
          zIndex: 1,
          pt: { xs: 6, md: 9 },
          pb: { xs: 6, md: 7 },
          display: "flex",
          flexWrap: "wrap",
          gap: { xs: 6, md: 7 },
          alignItems: "center",
        }}
      >
        <Box sx={{ flex: "1 1 460px", minWidth: 0 }}>
          <Typography
            sx={{ m: 0, mb: 2.5, fontSize: 15, color: landingColors.muted, ...rise(0) }}
          >
            <Box component="strong" sx={{ color: landingColors.green }}>
              {heroContent.greeting}
            </Box>{" "}
            {heroContent.eyebrow}
          </Typography>

          <Typography
            component="h1"
            variant="h1"
            sx={{ m: 0, color: landingColors.navy, ...rise(0) }}
          >
            {heroContent.titleLead}{" "}
            <Box
              component="span"
              sx={{ position: "relative", whiteSpace: "nowrap" }}
            >
              {heroContent.titleEmphasis}
              <Box
                component="svg"
                aria-hidden="true"
                focusable="false"
                viewBox="0 0 300 20"
                preserveAspectRatio="none"
                sx={{
                  position: "absolute",
                  left: 0,
                  bottom: -10,
                  width: "100%",
                  height: 16,
                  overflow: "visible",
                  "& path": {
                    strokeDasharray: 320,
                    animation: `${drawStroke} 1.1s ease-out 700ms both`,
                  },
                }}
              >
                <path
                  d="M4 14 C 70 4, 150 4, 296 10"
                  fill="none"
                  stroke={landingColors.green}
                  strokeWidth={6}
                  strokeLinecap="round"
                />
              </Box>
            </Box>
          </Typography>

          <Typography
            sx={{
              mt: 3,
              mb: 0,
              fontSize: { xs: 17, md: 19 },
              color: landingColors.body,
              maxWidth: 520,
              ...rise(150),
            }}
          >
            {heroContent.description}
          </Typography>

          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              gap: 2.5,
              alignItems: "center",
              mt: 4.5,
              ...rise(300),
            }}
          >
            <Button
              component="a"
              href={heroContent.primaryCta.href}
              variant="contained"
              color="success"
              sx={{ px: 3.25, py: 1.75, fontSize: 16 }}
            >
              {heroContent.primaryCta.label}
            </Button>
            <Box
              component="a"
              href={heroContent.secondaryCta.href}
              sx={{
                fontWeight: 600,
                color: landingColors.green,
                textDecoration: "underline",
                textUnderlineOffset: "4px",
                transition: "color 200ms ease",
                "&:hover": { color: landingColors.greenDark },
              }}
            >
              {heroContent.secondaryCta.label}
            </Box>
          </Box>
        </Box>

        <Box
          sx={{ flex: "1 1 440px", minWidth: 0, position: "relative", ...rise(150) }}
        >
          <DiamondLattice
            sx={{ top: -28, right: -28, width: "62%", height: "70%" }}
          />
          <HeroContactCard christmas={christmas} />
        </Box>
      </Box>
    </Box>
  );
}
