import { Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { landingColors } from "../theme/landingColors";

type SectionHeadingProps = {
  title: string;
  /** Bisaya/English subline shown under the title. */
  subline: string;
  id?: string;
  color?: string;
  sublineColor?: string;
  sx?: SxProps<Theme>;
};

/** H2 with a smaller, lighter subline, used by every landing section. */
export default function SectionHeading({
  title,
  subline,
  id,
  color = landingColors.navy,
  sublineColor = landingColors.green,
  sx,
}: SectionHeadingProps) {
  return (
    <Typography
      id={id}
      component="h2"
      variant="h2"
      sx={[{ m: 0, color }, ...(Array.isArray(sx) ? sx : [sx])]}
    >
      {title}
      <Typography
        component="span"
        sx={{
          display: "block",
          mt: 0.75,
          fontFamily: "inherit",
          fontSize: "1.25rem",
          fontWeight: 500,
          lineHeight: 1.3,
          letterSpacing: 0,
          color: sublineColor,
        }}
      >
        {subline}
      </Typography>
    </Typography>
  );
}
