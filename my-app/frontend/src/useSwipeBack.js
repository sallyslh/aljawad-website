import { useEffect, useRef } from "react";

const EDGE_ZONE = 28; // swipe must start within this many px of the left edge
const DISTANCE_THRESHOLD = 70; // how far right it must travel to count
const MAX_VERTICAL_RATIO = 0.5; // keeps a mostly-downward scroll from triggering it

// iOS-style "swipe from the left edge to go back" — attach to whatever the
// current page's back button already calls, so the gesture and the button
// always agree on where "back" goes.
// iPhone/iPad browsers have their own edge swipe for "back", which now closes
// the screen through the browser history (see useHistoryLayers). Running this
// one too would fight it, so it only runs elsewhere (e.g. Android).
const HAS_NATIVE_SWIPE_BACK =
  typeof navigator !== "undefined" &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));

export default function useSwipeBack(onBack) {
  const start = useRef(null);

  useEffect(() => {
    if (HAS_NATIVE_SWIPE_BACK) return undefined;
    const handleTouchStart = (e) => {
      const touch = e.touches[0];
      start.current = touch.clientX <= EDGE_ZONE ? { x: touch.clientX, y: touch.clientY } : null;
    };

    const handleTouchEnd = (e) => {
      if (!start.current) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.current.x;
      const dy = Math.abs(touch.clientY - start.current.y);
      start.current = null;
      if (dx > DISTANCE_THRESHOLD && dy < dx * MAX_VERTICAL_RATIO) {
        onBack();
      }
    };

    window.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchend", handleTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, [onBack]);
}
