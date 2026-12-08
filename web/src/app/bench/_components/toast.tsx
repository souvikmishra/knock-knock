"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";

const UI_EASE = [0.23, 1, 0.32, 1] as const;
const SHOW_MS = 1800;

interface Shown { id: number; text: string }

/** A message that shows for a moment; calling `toast` again replaces it and restarts the clock. */
export function useToast() {
  const [shown, setShown] = useState<Shown | null>(null);
  const timer = useRef(0), next = useRef(0);
  const toast = useCallback((text: string) => {
    window.clearTimeout(timer.current);
    setShown({ id: ++next.current, text });
    timer.current = window.setTimeout(() => setShown(null), SHOW_MS);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return [shown, toast] as const;
}

// Top centre, under the top bar. The live region stays mounted so screen readers hear every message.
export function Toast({ shown }: { shown: Shown | null }) {
  const reduce = useReducedMotion();
  const t = reduce ? { duration: 0 } : { duration: 0.2, ease: UI_EASE };
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[68px] z-50 flex justify-center px-4">
      <AnimatePresence>
        {shown && (
          <motion.div
            key={shown.id}
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={t}
            className="absolute rounded-[8px] bg-foreground px-3 py-2 text-[13px] font-medium text-background"
          >
            {shown.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
