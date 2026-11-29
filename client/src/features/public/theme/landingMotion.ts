import { keyframes } from "@emotion/react";

export const easeOut = "cubic-bezier(.2,.7,.2,1)";
export const easePop = "cubic-bezier(.3,1.4,.5,1)";

export const riseIn = keyframes`
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: none; }
`;

/** Hand-drawn underline: path uses stroke-dasharray 320. */
export const drawStroke = keyframes`
  from { stroke-dashoffset: 320; }
  to { stroke-dashoffset: 0; }
`;

export const sunPulse = keyframes`
  0%, 100% { box-shadow: 0 0 0 0 rgba(143, 224, 174, 0.55); }
  50% { box-shadow: 0 0 0 14px rgba(143, 224, 174, 0); }
`;

export const swing = keyframes`
  0%, 100% { transform: rotate(-4deg); }
  50% { transform: rotate(4deg); }
`;

export const twinkle = keyframes`
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
`;

/** Generic drift; set --drift-x / --drift-y on the animated element. */
export const drift = keyframes`
  from { transform: translate3d(0, 0, 0); }
  to { transform: translate3d(var(--drift-x, 0px), var(--drift-y, 0px), 0); }
`;

export const cloudDrift = keyframes`
  from { transform: translateX(-140px); }
  to { transform: translateX(140px); }
`;
