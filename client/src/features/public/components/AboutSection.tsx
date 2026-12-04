import { Box, Typography } from "@mui/material";
import { aboutContent, coreValues } from "../data/landingContent";
import { landingAccents, landingColors } from "../theme/landingColors";
import { landingContainerSx, landingSectionPy } from "../theme/landingLayout";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

export default function AboutSection() {
  const statements = [
    { title: aboutContent.missionTitle, text: aboutContent.mission },
    { title: aboutContent.visionTitle, text: aboutContent.vision },
  ];

  return (
    <Box
      component="section"
      id="about"
      aria-labelledby="about-heading"
      sx={{ bgcolor: landingColors.mintBg }}
    >
      <Box
        sx={{
          ...landingContainerSx,
          py: landingSectionPy,
          display: "flex",
          flexWrap: "wrap",
          gap: { xs: 5, md: 8 },
          alignItems: "center",
        }}
      >
        <Reveal
          variant="left"
          sx={{
            flex: "1 1 420px",
            minWidth: 0,
            bgcolor: landingColors.navy,
            color: "#FFFFFF",
            borderRadius: "16px",
            p: { xs: 3.5, md: 5 },
            display: "flex",
            flexDirection: "column",
            gap: 3.5,
          }}
        >
          {statements.map((statement) => (
            <Box key={statement.title}>
              <Typography
                component="h3"
                variant="h3"
                sx={{ m: 0, color: landingColors.mint }}
              >
                {statement.title}
              </Typography>
              <Typography sx={{ mt: 1, color: landingAccents.onNavyText }}>
                {statement.text}
              </Typography>
            </Box>
          ))}
        </Reveal>

        <Box sx={{ flex: "1 1 460px", minWidth: 0 }}>
          <Reveal variant="right" delay={120}>
            <SectionHeading
              id="about-heading"
              title={aboutContent.title}
              subline={aboutContent.subline}
            />
            <Typography sx={{ mt: 2.75, color: landingColors.body }}>
              {aboutContent.story}
            </Typography>
          </Reveal>

          <Box
            component="ul"
            aria-label="Core values"
            sx={{
              listStyle: "none",
              m: 0,
              mt: 3.5,
              p: 0,
              display: "grid",
              gridTemplateColumns: {
                xs: "minmax(0, 1fr)",
                sm: "repeat(2, minmax(0, 1fr))",
              },
              gap: "20px 28px",
            }}
          >
            {coreValues.map((value, index) => (
              <Reveal key={value.name} component="li" delay={350 + index * 100}>
                <Typography
                  component="h3"
                  variant="h3"
                  sx={{ m: 0, fontSize: 17, color: landingColors.green }}
                >
                  {value.name}
                </Typography>
                <Typography
                  sx={{ mt: 0.5, fontSize: 15, color: landingColors.body }}
                >
                  {value.description}
                </Typography>
              </Reveal>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
