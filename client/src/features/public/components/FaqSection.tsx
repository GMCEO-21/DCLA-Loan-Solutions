import { useState } from "react";
import { Box, Typography } from "@mui/material";
import { faqContent, faqItems, navbarContent } from "../data/landingContent";
import { landingColors } from "../theme/landingColors";
import {
  inlineLinkSx,
  landingContainerSx,
  landingSectionPy,
} from "../theme/landingLayout";
import Reveal from "./Reveal";
import SectionHeading from "./SectionHeading";

export default function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <Box
      component="section"
      id="faq"
      aria-labelledby="faq-heading"
      sx={{
        ...landingContainerSx,
        pt: 0,
        pb: landingSectionPy,
        display: "flex",
        flexWrap: "wrap",
        gap: { xs: 5, md: 7 },
      }}
    >
      <Reveal variant="left" sx={{ flex: "1 1 300px", minWidth: 0 }}>
        <SectionHeading
          id="faq-heading"
          title={faqContent.title}
          subline={faqContent.subline}
        />
        <Typography sx={{ mt: 2.25, color: landingColors.body }}>
          {faqContent.lead}
          <Box component="a" href={navbarContent.contactHref} sx={inlineLinkSx}>
            {faqContent.link}
          </Box>
          .
        </Typography>
      </Reveal>

      <Box
        sx={{
          flex: "2 1 560px",
          minWidth: 0,
          borderTop: `1px solid ${landingColors.line}`,
        }}
      >
        {faqItems.map((item, index) => {
          const open = openIndex === index;
          const buttonId = `faq-question-${index}`;
          const panelId = `faq-answer-${index}`;

          return (
            <Reveal
              key={item.question}
              delay={100 + index * 100}
              sx={{ borderBottom: `1px solid ${landingColors.line}` }}
            >
              <Typography component="h3" sx={{ m: 0 }}>
                <Box
                  component="button"
                  type="button"
                  id={buttonId}
                  aria-expanded={open}
                  aria-controls={panelId}
                  onClick={() => setOpenIndex(open ? null : index)}
                  sx={{
                    width: "100%",
                    minHeight: 44,
                    background: "none",
                    border: 0,
                    py: 2.75,
                    px: 0,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 2,
                    textAlign: "left",
                    cursor: "pointer",
                    font: "inherit",
                    fontSize: { xs: 17, md: 18 },
                    fontWeight: 600,
                    color: landingColors.ink,
                    transition: "color 200ms ease",
                    "&:hover": { color: landingColors.green },
                    "&:focus-visible": {
                      outline: `3px solid ${landingColors.green}`,
                      outlineOffset: 2,
                      borderRadius: "4px",
                    },
                  }}
                >
                  <span>{item.question}</span>
                  <Box
                    component="span"
                    aria-hidden="true"
                    sx={{
                      width: 24,
                      flexShrink: 0,
                      textAlign: "center",
                      fontSize: 26,
                      lineHeight: 1,
                      fontWeight: 400,
                      color: landingColors.green,
                      transform: open ? "rotate(45deg)" : "none",
                      transition: "transform 300ms ease",
                    }}
                  >
                    +
                  </Box>
                </Box>
              </Typography>
              <Box
                id={panelId}
                role="region"
                aria-labelledby={buttonId}
                data-open={open}
                sx={{
                  display: "grid",
                  gridTemplateRows: open ? "1fr" : "0fr",
                  opacity: open ? 1 : 0,
                  visibility: open ? "visible" : "hidden",
                  transition:
                    "grid-template-rows 350ms ease, opacity 350ms ease, visibility 350ms",
                }}
              >
                <Box sx={{ overflow: "hidden", minHeight: 0 }}>
                  <Typography
                    sx={{ m: 0, pr: { xs: 0, sm: 5 }, pb: 2.75, color: landingColors.body }}
                  >
                    {item.answer}
                  </Typography>
                </Box>
              </Box>
            </Reveal>
          );
        })}
      </Box>
    </Box>
  );
}
