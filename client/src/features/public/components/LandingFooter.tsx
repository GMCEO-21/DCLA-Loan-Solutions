import { Box, Button, Typography } from "@mui/material";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import dclaLogo from "../../../assets/dcla-logo.png";
import {
  brandName,
  contactDetails,
  footerContent,
  navLinks,
  seasonalGreetings,
} from "../data/landingContent";
import { landingAccents, landingColors } from "../theme/landingColors";
import { landingContainerSx } from "../theme/landingLayout";
import { headingFontSx } from "../theme/landingTypography";
import BanigStrip from "./decor/BanigStrip";
import Ridge from "./decor/Ridge";
import Sparkle from "./decor/Sparkle";

type LandingFooterProps = { christmas?: boolean };

const columnTitleSx = {
  m: 0,
  mb: 1.75,
  fontFamily: "inherit",
  fontSize: 13,
  fontWeight: 600,
  letterSpacing: "0.6px",
  textTransform: "uppercase",
  color: landingColors.mint,
} as const;

const mutedLinkSx = {
  color: landingAccents.onNavyMuted,
  transition: "color 200ms ease",
  "&:hover": { color: "#FFFFFF" },
} as const;

export default function LandingFooter({ christmas = false }: LandingFooterProps) {
  const offices = [
    { label: footerContent.mainOfficeLabel, value: contactDetails.mainOffice },
    {
      label: footerContent.satelliteOfficeLabel,
      value: contactDetails.satelliteOffice,
    },
  ];

  return (
    <>
      <Ridge variant="dusk" lights={christmas} />
      <Box
        component="footer"
        id="contact"
        aria-labelledby="contact-heading"
        sx={{ bgcolor: landingColors.navyDeep, color: "#FFFFFF" }}
      >
        <Box sx={{ ...landingContainerSx, pt: 5, pb: 3.5 }}>
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "flex-end",
              gap: 3,
              pb: 5,
              borderBottom: `1px solid ${landingAccents.footerDivider}`,
            }}
          >
            <Typography
              id="contact-heading"
              component="h2"
              variant="h2"
              sx={{ m: 0, maxWidth: 620, color: "#FFFFFF" }}
            >
              {footerContent.title}
            </Typography>
            <Button
              component="a"
              href={contactDetails.phoneHref}
              variant="contained"
              color="success"
              sx={{
                ...headingFontSx,
                px: 2.75,
                py: 1.75,
                borderRadius: "10px",
                fontSize: { xs: 20, sm: 24 },
                fontWeight: 700,
                lineHeight: 1.2,
              }}
            >
              {contactDetails.phone}
            </Button>
          </Box>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "minmax(0, 1fr)",
                sm: "repeat(2, minmax(0, 1fr))",
                md: "repeat(4, minmax(0, 1fr))",
              },
              gap: 5,
              py: 5,
            }}
          >
            <Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.25 }}>
                <Box
                  component="img"
                  src={dclaLogo}
                  alt=""
                  width={40}
                  height={40}
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: "10px",
                    objectFit: "cover",
                    display: "block",
                    bgcolor: "#FFFFFF",
                  }}
                />
                <Box
                  component="span"
                  sx={{ ...headingFontSx, fontWeight: 700, fontSize: 18 }}
                >
                  {brandName}
                </Box>
              </Box>
              <Typography
                sx={{ mt: 1.75, fontSize: 15, color: landingAccents.onNavyMuted }}
              >
                {footerContent.tagline}
              </Typography>
              {christmas && (
                <Typography
                  data-testid="footer-christmas-badge"
                  sx={{
                    mt: 2.5,
                    display: "flex",
                    width: "fit-content",
                    alignItems: "center",
                    gap: 1.25,
                    bgcolor: landingColors.xmasRed,
                    color: "#FFFFFF",
                    px: 1.75,
                    py: 1,
                    borderRadius: 999,
                    fontSize: 14,
                    fontWeight: 600,
                  }}
                >
                  <Sparkle
                    size={14}
                    color={landingAccents.warmLight}
                    sx={{ position: "relative", flexShrink: 0 }}
                  />
                  {seasonalGreetings.footerBadge}
                </Typography>
              )}
            </Box>

            <Box>
              <Typography component="h3" sx={columnTitleSx}>
                {footerContent.getInTouchTitle}
              </Typography>
              <Typography sx={{ m: 0, mb: 0.75, color: landingAccents.onNavyMuted }}>
                {footerContent.getInTouchText}
              </Typography>
              <Box
                component="a"
                href={contactDetails.emailHref}
                sx={{ ...mutedLinkSx, overflowWrap: "anywhere" }}
              >
                {contactDetails.email}
              </Box>
            </Box>

            <Box>
              <Typography component="h3" sx={columnTitleSx}>
                {footerContent.visitTitle}
              </Typography>
              <Box sx={{ display: "flex", flexDirection: "column", gap: 1.75 }}>
                {offices.map((office) => (
                  <Box key={office.label} sx={{ display: "flex", gap: 1.25 }}>
                    <LocationOnOutlinedIcon
                      aria-hidden="true"
                      sx={{
                        fontSize: 18,
                        mt: 0.5,
                        flexShrink: 0,
                        color: landingColors.mint,
                      }}
                    />
                    <Typography sx={{ m: 0, color: landingAccents.onNavyMuted }}>
                      <Box
                        component="strong"
                        sx={{ display: "block", color: "#FFFFFF", fontWeight: 600 }}
                      >
                        {office.label}
                      </Box>
                      {office.value}
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Box>

            <Box component="nav" aria-label={footerContent.exploreLabel}>
              <Typography component="h3" sx={columnTitleSx}>
                {footerContent.exploreTitle}
              </Typography>
              <Box
                component="ul"
                sx={{
                  listStyle: "none",
                  m: 0,
                  p: 0,
                  display: "flex",
                  flexDirection: "column",
                  gap: 1,
                }}
              >
                {navLinks.map((link) => (
                  <li key={link.href}>
                    <Box component="a" href={link.href} sx={mutedLinkSx}>
                      {link.label}
                    </Box>
                  </li>
                ))}
              </Box>
            </Box>
          </Box>

          <Box
            sx={{
              pt: 2.5,
              borderTop: `1px solid ${landingAccents.footerDivider}`,
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: 1.5,
              fontSize: 14,
              color: landingAccents.footerMuted,
            }}
          >
            <span>
              © {new Date().getFullYear()} {footerContent.rights}
            </span>
            <Box
              component="a"
              href="#home"
              sx={{
                color: landingAccents.footerMuted,
                transition: "color 200ms ease",
                "&:hover": { color: "#FFFFFF" },
              }}
            >
              {footerContent.backToTop}
            </Box>
          </Box>
        </Box>
        <BanigStrip variant="dark" />
      </Box>
    </>
  );
}
