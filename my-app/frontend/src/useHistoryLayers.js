import { useEffect, useRef } from "react";

// Keeps the browser's history in step with how many screens are open on top
// of the menu (a dish, the cart, My Orders, a panel). Each one gets its own
// history entry, so the phone's own "back" — the iPhone swipe from the left
// edge, Android's back gesture or button, the browser's back arrow — closes
// the top screen instead of leaving the site.
//
// depth: how many layers are open right now (0 = just the menu).
// closeTop: closes the top-most layer; called when the user goes back.
export default function useHistoryLayers(depth, closeTop) {
  const pushed = useRef(0); // history entries this app has added
  const ignoreNextPop = useRef(false); // set when we rewind history ourselves
  const closeTopRef = useRef(closeTop);

  useEffect(() => {
    closeTopRef.current = closeTop;
  });

  useEffect(() => {
    // The menu restores its own scroll position; don't let the browser jump.
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";
    const onPop = () => {
      if (ignoreNextPop.current) {
        ignoreNextPop.current = false;
        return;
      }
      if (pushed.current > 0) {
        pushed.current -= 1;
        closeTopRef.current();
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    // A screen opened: add an entry for it.
    while (pushed.current < depth) {
      pushed.current += 1;
      window.history.pushState({ ajLayer: pushed.current }, "");
    }
    // A screen closed with an in-app button: rewind the matching entries so
    // the browser's back history doesn't keep stale ones.
    if (pushed.current > depth) {
      const steps = pushed.current - depth;
      pushed.current = depth;
      ignoreNextPop.current = true;
      window.history.go(-steps);
    }
  }, [depth]);
}
