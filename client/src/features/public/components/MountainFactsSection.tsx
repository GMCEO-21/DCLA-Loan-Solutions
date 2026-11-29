import { Box, Typography } from "@mui/material";
import CalendarTodayOutlinedIcon from "@mui/icons-material/CalendarTodayOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import PeopleOutlineOutlinedIcon from "@mui/icons-material/PeopleOutlineOutlined";
import type { FactIcon } from "../data/landingContent";
import { factsContent } from "../data/landingContent";
import { landingAccents, landingColors } from "../theme/landingColors";
import { landingContainerSx } from "../theme/landingLayout";
import Reveal from "./Reveal";
import BanigStrip from "./decor/BanigStrip";
import Ridge from "./decor/Ridge";

const icons: Record<FactIcon, typeof CalendarTodayOutlinedIcon> = {
  calendar: CalendarTodayOutlinedIcon,
  pin: LocationOnOutlinedIcon,
  people: PeopleOutlineOutlinedIcon,
};

export default function MountainFactsSection() {
  return (
    <Box component="section" aria-label={factsContent.label}>
      <Ridge variant="hills" />
      <Box sx={{ bgcolor: landingColors.green }}>
        <Box
          component="ul"
          sx={{
            ...landingContainerSx,
            listStyle: "none",
            m: "0 auto",
            pt: 2.25,
            pb: 5.5,
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "repeat(3, minmax(0, 1fr))" },
            gap: { xs: 3, md: 3.5 },
          }}
        >
          {factsContent.items.map((fact, index) => {
            const Icon = icons[fact.icon];
            return (
              <Reveal
                key={fact.title}
                component="li"
                delay={index * 120}
                sx={{
                  display: "flex",
                  gap: 2,
                  alignItems: "flex-start",
                  "&:not(:first-of-type)": {
                    borderLeft: { md: "1px solid rgba(255, 255, 255, 0.22)" },
                    pl: { md: 4 },
                  },
                }}
              >
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 46,
                    height: 46,
                    borderRadius: "50%",
                    border: `1.5px solid ${landingColors.mint}`,
                    color: landingColors.mint,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <Icon sx={{ fontSize: 22 }} />
                </Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography
                    component="p"
                    variant="h3"
                    sx={{
                      m: 0,
                      fontSize: { xs: 22, md: 26 },
                      lineHeight: 1.15,
                      color: "#FFFFFF",
                    }}
                  >
                    {fact.title}
                  </Typography>
                  <Typography
                    sx={{ mt: 0.5, fontSize: 15, color: landingAccents.onGreenText }}
                  >
                    {fact.text}
                  </Typography>
                </Box>
              </Reveal>
            );
          })}
        </Box>
      </Box>
      <BanigStrip variant="light" />
    </Box>
  );
}
