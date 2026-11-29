import { Box, Button, Typography } from "@mui/material";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import type { ReactNode } from "react";
import {
  contactCardContent,
  contactDetails,
  seasonalGreetings,
} from "../data/landingContent";
import { landingColors } from "../theme/landingColors";
import { sunPulse } from "../theme/landingMotion";

type HeroContactCardProps = { christmas?: boolean };

type ContactRow = {
  label: string;
  value: string;
  href?: string;
  icon: ReactNode;
};

const iconSx = { fontSize: 18 };

export default function HeroContactCard({
  christmas = false,
}: HeroContactCardProps) {
  const rows: ContactRow[] = [
    {
      label: contactCardContent.phoneLabel,
      value: contactDetails.phone,
      href: contactDetails.phoneHref,
      icon: <PhoneOutlinedIcon sx={iconSx} />,
    },
    {
      label: contactCardContent.emailLabel,
      value: contactDetails.email,
      href: contactDetails.emailHref,
      icon: <EmailOutlinedIcon sx={iconSx} />,
    },
    {
      label: contactCardContent.mainOfficeLabel,
      value: contactDetails.mainOffice,
      icon: <LocationOnOutlinedIcon sx={iconSx} />,
    },
    {
      label: contactCardContent.satelliteOfficeLabel,
      value: contactDetails.satelliteOffice,
      icon: <LocationOnOutlinedIcon sx={iconSx} />,
    },
  ];

  return (
    <Box
      component="aside"
      aria-labelledby="hero-contact-heading"
      data-testid="hero-contact-card"
      sx={{
        position: "relative",
        bgcolor: "#FFFFFF",
        border: `1px solid ${landingColors.line}`,
        borderRadius: "16px",
        overflow: "hidden",
        boxShadow: "0 18px 40px rgba(30, 47, 125, 0.10)",
        transition: "transform 250ms ease, box-shadow 250ms ease",
        "&:hover": {
          transform: "translateY(-3px)",
          boxShadow: "0 22px 44px rgba(30, 47, 125, 0.14)",
        },
        "@media (prefers-reduced-motion: reduce)": {
          "&:hover": { transform: "none" },
        },
      }}
    >
      {christmas && (
        <Box
          aria-hidden="true"
          data-testid="hero-card-ribbon"
          sx={{
            position: "absolute",
            zIndex: 2,
            top: 26,
            right: -46,
            width: 190,
            transform: "rotate(40deg)",
            bgcolor: landingColors.xmasRed,
            color: "#FFFFFF",
            textAlign: "center",
            fontSize: 12,
            fontWeight: 700,
            letterSpacing: "0.4px",
            py: 0.75,
            borderBlock: `2px solid ${landingColors.gold}`,
          }}
        >
          {seasonalGreetings.ribbon}
        </Box>
      )}

      <Box
        aria-hidden="true"
        sx={{
          position: "relative",
          height: 110,
          bgcolor: landingColors.navy,
          overflow: "hidden",
        }}
      >
        <Box
          sx={{
            position: "absolute",
            top: 22,
            right: 64,
            width: 44,
            height: 44,
            borderRadius: "50%",
            bgcolor: landingColors.mint,
            animation: `${sunPulse} 3.6s ease-in-out infinite`,
          }}
        />
        <svg
          viewBox="0 0 480 110"
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
        >
          <path
            d="M0 110 L0 62 L70 40 L150 64 L240 22 L330 60 L410 38 L480 56 L480 110 Z"
            fill={landingColors.navyLight}
          />
          <path
            d="M0 110 L0 84 L110 66 L220 88 L330 64 L480 86 L480 110 Z"
            fill={landingColors.green}
          />
        </svg>
      </Box>

      <Box sx={{ p: { xs: 3, sm: "28px 32px 32px" } }}>
        <Typography
          sx={{ m: 0, fontSize: 14, fontWeight: 600, color: landingColors.green }}
        >
          {contactCardContent.label}
        </Typography>
        <Typography
          id="hero-contact-heading"
          component="h2"
          variant="h3"
          sx={{
            mt: 0.5,
            fontSize: { xs: 22, sm: 26 },
            lineHeight: 1.2,
            color: landingColors.navy,
          }}
        >
          {contactCardContent.title}
        </Typography>
        <Typography sx={{ mt: 1.25, fontSize: 15, color: landingColors.muted }}>
          {contactCardContent.description}
        </Typography>

        <Box
          component="ul"
          sx={{
            listStyle: "none",
            m: 0,
            mt: 2.75,
            p: 0,
            display: "flex",
            flexDirection: "column",
            gap: 1.75,
          }}
        >
          {rows.map((row) => (
            <Box
              component="li"
              key={row.label}
              sx={{ display: "flex", gap: 1.75, alignItems: "flex-start" }}
            >
              <Box
                aria-hidden="true"
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  bgcolor: landingColors.mintBg,
                  color: landingColors.green,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                {row.icon}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Box
                  component="span"
                  sx={{ display: "block", fontSize: 13, color: landingColors.muted }}
                >
                  {row.label}
                </Box>
                {row.href ? (
                  <Box
                    component="a"
                    href={row.href}
                    sx={{
                      display: "block",
                      fontWeight: 600,
                      color: landingColors.ink,
                      overflowWrap: "anywhere",
                      transition: "color 200ms ease",
                      "&:hover": { color: landingColors.green },
                    }}
                  >
                    {row.value}
                  </Box>
                ) : (
                  <Box
                    component="span"
                    sx={{ display: "block", fontWeight: 600 }}
                  >
                    {row.value}
                  </Box>
                )}
              </Box>
            </Box>
          ))}
        </Box>

        <Button
          component="a"
          href={contactDetails.phoneHref}
          variant="contained"
          color="success"
          fullWidth
          sx={{ mt: 3, py: 1.6, fontSize: 15 }}
        >
          {contactCardContent.cta}
        </Button>
      </Box>
    </Box>
  );
}
