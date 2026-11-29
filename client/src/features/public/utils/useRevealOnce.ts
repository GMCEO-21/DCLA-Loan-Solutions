import { useEffect, useRef, useState } from "react";
import { useMediaQuery } from "@mui/material";

export const prefersReducedMotionQuery = "(prefers-reduced-motion: reduce)";

/**
 * Flips `visible` to true the first time the element enters the viewport.
 * Without IntersectionObserver, or with reduced motion, it is visible at once.
 */
export function useRevealOnce<T extends Element>(threshold = 0.12) {
  const ref = useRef<T | null>(null);
  const reducedMotion = useMediaQuery(prefersReducedMotionQuery);
  const [seen, setSeen] = useState(
    () => typeof IntersectionObserver === "undefined",
  );

  useEffect(() => {
    const element = ref.current;
    if (!element || seen || typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setSeen(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -8%", threshold },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [seen, threshold]);

  return { ref, visible: seen || reducedMotion, reducedMotion };
}
