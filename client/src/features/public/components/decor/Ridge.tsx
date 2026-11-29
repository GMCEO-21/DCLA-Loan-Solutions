import { Box } from "@mui/material";
import { landingAccents } from "../../theme/landingColors";
import { twinkle } from "../../theme/landingMotion";
import Cloud from "./Cloud";
import {
  duskLayers,
  duskLights,
  hillClouds,
  hillLayers,
  pineTrees,
  ridgeHeightAt,
  smoothRidgePath,
  smoothRidgeThrough,
} from "./decorShapes";

const DUSK_HEIGHT = 130;

type RidgeProps =
  | { variant: "hills" }
  | { variant: "dusk"; lights?: boolean };

function RollingHills() {
  const [back, mid, near, front] = hillLayers;

  return (
    <Box
      aria-hidden="true"
      sx={{ position: "relative", height: 170, overflow: "hidden" }}
    >
      <svg
        viewBox="0 0 1440 170"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      >
        {[back, mid, near].map((layer) => (
          <path
            key={layer.fill}
            d={smoothRidgePath(layer.heights)}
            fill={layer.fill}
          />
        ))}
        {pineTrees.map((tree) => (
          <path key={tree} d={tree} fill={landingAccents.pine} />
        ))}
        <path d={smoothRidgePath(front.heights)} fill={front.fill} />
      </svg>
      {hillClouds.map((cloud) => (
        <Cloud
          key={cloud.left}
          width={cloud.width}
          duration={cloud.duration}
          reverse={cloud.reverse}
          sx={{ left: cloud.left, top: cloud.top, opacity: cloud.opacity }}
        />
      ))}
    </Box>
  );
}

function DuskRidges({ lights }: { lights: boolean }) {
  return (
    <Box
      aria-hidden="true"
      sx={{
        position: "relative",
        height: DUSK_HEIGHT,
        overflow: "hidden",
        "& .ridge-light": {
          animation: `${twinkle} 1.8s ease-in-out infinite`,
        },
      }}
    >
      <svg
        viewBox={`0 0 1440 ${DUSK_HEIGHT}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
      >
        {duskLayers.map((layer) => (
          <path
            key={layer.fill}
            d={smoothRidgeThrough(layer.points, DUSK_HEIGHT)}
            fill={layer.fill}
          />
        ))}
        {lights && (
          <g data-testid="dusk-lights">
            {duskLights.map(([cx, layer, depth], index) => (
              <circle
                key={`${cx}-${layer}`}
                className="ridge-light"
                cx={cx}
                cy={ridgeHeightAt(duskLayers[layer].points, cx) + depth}
                r={2.6}
                fill={landingAccents.warmLight}
                style={{ animationDelay: `${(index % 6) * 0.33}s` }}
              />
            ))}
          </g>
        )}
      </svg>
    </Box>
  );
}

/** Rolling green hills, or navy dusk ridges with optional lights. */
export default function Ridge(props: RidgeProps) {
  if (props.variant === "dusk") {
    return <DuskRidges lights={props.lights ?? false} />;
  }
  return <RollingHills />;
}
