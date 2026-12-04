import { Box, Typography } from "@mui/material";
import {
  applyContent,
  applySteps,
  requirements,
} from "../data/landingContent";
import { landingAccents, landingColors } from "../theme/landingColors";
import { landingContainerSx } from "../theme/landingLayout";
import { headingFontSx } from "../theme/landingTypography";
import { useRevealOnce } from "../utils/useRevealOnce";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";
import ChristmasLights from "./decor/ChristmasLights";
import DiamondLattice from "./decor/DiamondLattice";
import Parol from "./decor/Parol";
import { applyParols } from "./decor/christmasDecor";

type HowToApplySectionProps = { christmas?: boolean };

type CheckProps = { drawn: boolean; delay: number };

/** Green check that draws itself once `drawn` turns true. */
function DrawnCheck({ drawn, delay }: CheckProps) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="22"
      height="22"
      viewBox="0 0 22 22"
      style={{ flexShrink: 0, marginTop: 2 }}
    >
      <circle cx="11" cy="11" r="11" fill={landingColors.mintBg} />
      <path
        data-drawn={drawn}
        d="M6.5 11.5 L9.5 14.5 L15.5 8"
        fill="none"
        stroke={landingColors.green}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          strokeDasharray: 24,
          strokeDashoffset: drawn ? 0 : 24,
          transition: `stroke-dashoffset 500ms ease-out ${delay}ms`,
        }}
      />
    </svg>
  );
}

export default function HowToApplySection({
  christmas = false,
}: HowToApplySectionProps) {
  const checklist = useRevealOnce<HTMLDivElement>();

  return (
    <Box
      component="section"
      id="apply"
      aria-labelledby="apply-heading"
      sx={{ ...landingContainerSx, pt: { xs: 5, md: 7 }, pb: { xs: 8, md: 12 } }}
    >
      <Reveal
        sx={{
          position: "relative",
          overflow: "hidden",
          bgcolor: landingColors.navy,
          color: "#FFFFFF",
          borderRadius: "18px",
          px: { xs: 3, sm: 5, md: 7 },
          py: { xs: 6, md: 8 },
          display: "flex",
          flexWrap: "wrap",
          gap: { xs: 5, md: 7 },
        }}
      >
        <DiamondLattice
          variant="navy"
          sx={{ top: 0, right: 0, width: 360, maxWidth: "70%", height: 260 }}
        />

        {christmas && (
          <Box aria-hidden="true" data-testid="apply-christmas-decor">
            <ChristmasLights
              variant="apply"
              sx={{ position: "absolute", top: 0, left: 0, right: 0 }}
            />
            {applyParols.map((parol) => (
              <Parol
                key={parol.right}
                size={parol.size}
                star={parol.star}
                inner={parol.inner}
                tails={parol.tails}
                centerTail={parol.centerTail}
                stringColor={landingAccents.footerMuted}
                swingDuration={parol.swingDuration}
                reverse={parol.reverse}
                sx={{
                  right: parol.right,
                  display: { xs: "none", sm: "block" },
                }}
              />
            ))}
          </Box>
        )}

        <Box sx={{ position: "relative", flex: "2 1 520px", minWidth: 0 }}>
          <SectionHeading
            id="apply-heading"
            title={applyContent.title}
            subline={applyContent.subline}
            color="#FFFFFF"
            sublineColor={landingColors.mint}
          />
          <Box
            component="ol"
            sx={{
              listStyle: "none",
              m: 0,
              mt: 4.5,
              p: 0,
              display: "flex",
              flexDirection: "column",
              gap: 3.25,
            }}
          >
            {applySteps.map((step, index) => (
              <Reveal
                key={step.title}
                component="li"
                variant="right"
                delay={300 + index * 140}
                sx={{ display: "flex", gap: 2.5 }}
              >
                <Reveal
                  component="span"
                  variant="pop"
                  delay={400 + index * 140}
                  sx={{
                    ...headingFontSx,
                    display: "inline-block",
                    width: 32,
                    flexShrink: 0,
                    fontSize: 22,
                    fontWeight: 700,
                    lineHeight: 1.3,
                    color: landingColors.mint,
                  }}
                >
                  {index + 1}
                </Reveal>
                <Box>
                  <Typography
                    component="h3"
                    sx={{
                      m: 0,
                      fontFamily: "inherit",
                      fontSize: 18,
                      fontWeight: 700,
                      lineHeight: 1.4,
                    }}
                  >
                    {step.title}
                  </Typography>
                  {step.description && (
                    <Typography sx={{ mt: 0.5, color: landingAccents.onNavyMuted }}>
                      {step.description}
                    </Typography>
                  )}
                </Box>
              </Reveal>
            ))}
          </Box>
        </Box>

        <Reveal
          delay={350}
          sx={{
            position: "relative",
            flex: "1 1 300px",
            minWidth: 0,
            alignSelf: "flex-start",
            bgcolor: landingColors.cream,
            color: landingColors.ink,
            borderRadius: "12px",
            p: { xs: 3, md: 4 },
          }}
        >
          <Box ref={checklist.ref}>
            <Typography
              component="h3"
              variant="h3"
              sx={{ m: 0, fontSize: 22, color: landingColors.navy }}
            >
              {applyContent.prepareTitle}
            </Typography>
            <Box
              component="ul"
              sx={{
                listStyle: "none",
                m: 0,
                mt: 2.25,
                p: 0,
                display: "flex",
                flexDirection: "column",
                gap: 1.5,
              }}
            >
              {requirements.map((requirement, index) => (
                <Box
                  component="li"
                  key={requirement}
                  sx={{ display: "flex", gap: 1.5, alignItems: "flex-start" }}
                >
                  <DrawnCheck
                    drawn={checklist.visible}
                    delay={700 + index * 180}
                  />
                  <span>{requirement}</span>
                </Box>
              ))}
            </Box>
            <Typography sx={{ mt: 2.5, fontSize: 14, color: landingColors.muted }}>
              {applyContent.note}
            </Typography>
          </Box>
        </Reveal>
      </Reveal>
    </Box>
  );
}
