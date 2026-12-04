import { Box, Typography } from "@mui/material";
import { loanTypes, loansContent, navbarContent } from "../data/landingContent";
import { landingAccents, landingColors } from "../theme/landingColors";
import {
  inlineLinkSx,
  landingContainerSx,
  landingSectionPy,
} from "../theme/landingLayout";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

export default function LoanServicesSection() {
  return (
    <Box
      component="section"
      id="loans"
      aria-labelledby="loans-heading"
      sx={{
        ...landingContainerSx,
        py: landingSectionPy,
        display: "flex",
        flexWrap: "wrap",
        gap: { xs: 5, md: 7 },
      }}
    >
      <Reveal variant="left" sx={{ flex: "1 1 300px", minWidth: 0 }}>
        <SectionHeading
          id="loans-heading"
          title={loansContent.title}
          subline={loansContent.subline}
        />
        <Typography sx={{ mt: 2.25, color: landingColors.body }}>
          {loansContent.intro}
        </Typography>
        <Typography sx={{ mt: 1.75, color: landingColors.body }}>
          {loansContent.helpLead}
          <Box component="a" href={navbarContent.contactHref} sx={inlineLinkSx}>
            {loansContent.helpLink}
          </Box>
          {loansContent.helpTail}
        </Typography>
      </Reveal>

      <Box
        component="ul"
        aria-label="Loan types"
        sx={{
          flex: "2 1 560px",
          minWidth: 0,
          listStyle: "none",
          m: 0,
          p: 0,
          borderTop: `2px solid ${landingColors.navy}`,
        }}
      >
        {loanTypes.map((loan, index) => (
          <Reveal
            key={loan.name}
            component="li"
            delay={100 + index * 90}
            sx={{ borderBottom: `1px solid ${landingColors.line}` }}
          >
            <Box
              sx={{
                py: 2.75,
                pr: 1,
                pl: 0,
                borderRadius: "6px",
                transition:
                  "background-color 250ms ease, padding-left 250ms ease",
                "&:hover": {
                  bgcolor: landingAccents.rowHover,
                  pl: 1.75,
                },
              }}
            >
              <Typography
                component="h3"
                variant="h3"
                sx={{ m: 0, color: landingColors.ink }}
              >
                {loan.name}
              </Typography>
              <Typography
                sx={{ mt: 0.5, fontSize: 15, color: landingColors.muted }}
              >
                {loan.description}
              </Typography>
            </Box>
          </Reveal>
        ))}
      </Box>
    </Box>
  );
}
