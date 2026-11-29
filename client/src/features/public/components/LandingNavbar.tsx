import { useEffect, useState } from "react";
import {
  AppBar,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  Stack,
  Toolbar,
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import CloseIcon from "@mui/icons-material/Close";
import { Link as RouterLink } from "react-router-dom";
import dclaLogo from "../../../assets/dcla-logo.png";
import { brandName, navLinks, navbarContent } from "../data/landingContent";
import { landingColors } from "../theme/landingColors";
import { headingFontSx } from "../theme/landingTypography";
import ChristmasLights from "./decor/ChristmasLights";

type LandingNavbarProps = { christmas?: boolean };

function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Box
      component="a"
      href="#home"
      aria-label={navbarContent.homeLabel}
      onClick={onClick}
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 1.25,
        minWidth: 0,
        color: landingColors.navy,
        borderRadius: "8px",
      }}
    >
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
          flexShrink: 0,
        }}
      />
      <Box
        component="span"
        sx={{
          ...headingFontSx,
          fontWeight: 700,
          fontSize: { xs: 17, sm: 19 },
          lineHeight: 1.1,
          whiteSpace: "nowrap",
        }}
      >
        {brandName}
      </Box>
    </Box>
  );
}

export default function LandingNavbar({ christmas = false }: LandingNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(() => window.scrollY > 8);
  const [activeSection, setActiveSection] = useState(() =>
    window.location.hash.slice(1),
  );
  const closeMobileMenu = () => setMobileMenuOpen(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const sections = navLinks
      .map(({ href }) => document.getElementById(href.slice(1)))
      .filter((section): section is HTMLElement => Boolean(section));
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActiveSection(visible.target.id);
      },
      { rootMargin: "-18% 0px -62%", threshold: [0.1, 0.35, 0.65] },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  const renderLinks = (mobile: boolean) =>
    navLinks.map(({ label, href }) => {
      const active = activeSection === href.slice(1);
      return (
        <Box
          key={href}
          component="a"
          href={href}
          aria-current={active ? "location" : undefined}
          onClick={() => {
            setActiveSection(href.slice(1));
            if (mobile) closeMobileMenu();
          }}
          sx={
            mobile
              ? {
                  display: "flex",
                  alignItems: "center",
                  minHeight: 48,
                  px: 2,
                  borderRadius: "8px",
                  fontWeight: active ? 600 : 500,
                  color: active ? landingColors.green : landingColors.ink,
                  bgcolor: active ? landingColors.mintBg : "transparent",
                  "&:hover": { bgcolor: landingColors.mintBg },
                }
              : {
                  position: "relative",
                  py: 0.5,
                  fontSize: 15,
                  fontWeight: active ? 600 : 500,
                  color: active ? landingColors.green : landingColors.ink,
                  transition: "color 200ms ease",
                  "&::after": {
                    content: '""',
                    position: "absolute",
                    left: 0,
                    right: 0,
                    bottom: -4,
                    height: 2,
                    bgcolor: landingColors.green,
                    transform: active ? "scaleX(1)" : "scaleX(0)",
                    transformOrigin: "left",
                    transition: "transform 250ms ease",
                  },
                  "&:hover": { color: landingColors.green },
                  "&:hover::after": { transform: "scaleX(1)" },
                }
          }
        >
          {label}
        </Box>
      );
    });

  const loginSx = {
    fontSize: 15,
    fontWeight: 600,
    color: landingColors.navy,
    transition: "color 200ms ease",
    "&:hover": { color: landingColors.green },
  } as const;

  return (
    <AppBar
      component="header"
      position="sticky"
      elevation={0}
      sx={{
        top: 0,
        bgcolor: landingColors.cream,
        color: landingColors.ink,
        borderBottom: `1px solid ${landingColors.line}`,
        boxShadow: scrolled ? "0 8px 24px rgba(30, 47, 125, 0.08)" : "none",
        transition: "box-shadow 200ms ease",
      }}
    >
      <Toolbar
        disableGutters
        sx={{
          maxWidth: 1200,
          width: "100%",
          mx: "auto",
          px: { xs: 2.5, md: 4 },
          minHeight: { xs: 68, md: 76 },
          gap: 3,
        }}
      >
        <Brand />

        <Stack
          component="nav"
          aria-label="Landing page"
          direction="row"
          sx={{
            display: { xs: "none", md: "flex" },
            gap: 3.5,
            ml: "auto",
          }}
        >
          {renderLinks(false)}
        </Stack>

        <Stack
          direction="row"
          alignItems="center"
          sx={{ display: { xs: "none", md: "flex" }, gap: 2.5 }}
        >
          <Box component={RouterLink} to="/login" sx={loginSx}>
            {navbarContent.login}
          </Box>
          <Button
            component="a"
            href={navbarContent.contactHref}
            variant="contained"
            color="success"
            sx={{ px: 2.25, py: 1.25, fontSize: 15 }}
          >
            {navbarContent.contact}
          </Button>
        </Stack>

        <IconButton
          aria-label={navbarContent.openMenu}
          onClick={() => setMobileMenuOpen(true)}
          sx={{
            display: { xs: "inline-flex", md: "none" },
            ml: "auto",
            width: 44,
            height: 44,
            color: landingColors.navy,
            border: `1px solid ${landingColors.line}`,
          }}
        >
          <MenuIcon />
        </IconButton>
      </Toolbar>

      {christmas && (
        <ChristmasLights
          variant="navbar"
          sx={{ position: "absolute", top: "100%", left: 0, right: 0 }}
        />
      )}

      <Drawer
        anchor="right"
        open={mobileMenuOpen}
        onClose={closeMobileMenu}
        PaperProps={{
          sx: {
            typography: "body1",
            color: landingColors.ink,
            width: "min(88vw, 360px)",
            bgcolor: landingColors.cream,
            borderRadius: 0,
          },
        }}
      >
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1,
            p: 2.5,
          }}
        >
          <Brand onClick={closeMobileMenu} />
          <IconButton
            aria-label={navbarContent.closeMenu}
            onClick={closeMobileMenu}
            sx={{ width: 44, height: 44 }}
          >
            <CloseIcon />
          </IconButton>
        </Box>
        <Divider sx={{ borderColor: landingColors.line }} />
        <Stack
          component="nav"
          aria-label="Landing page mobile"
          spacing={0.5}
          sx={{ p: 2 }}
        >
          {renderLinks(true)}
        </Stack>
        <Divider sx={{ borderColor: landingColors.line }} />
        <Stack spacing={1.5} sx={{ p: 2.5 }}>
          <Box
            component={RouterLink}
            to="/login"
            onClick={closeMobileMenu}
            sx={{ ...loginSx, py: 1 }}
          >
            {navbarContent.login}
          </Box>
          <Button
            component="a"
            href={navbarContent.contactHref}
            variant="contained"
            color="success"
            onClick={closeMobileMenu}
            sx={{ py: 1.4 }}
          >
            {navbarContent.contact}
          </Button>
        </Stack>
      </Drawer>
    </AppBar>
  );
}
