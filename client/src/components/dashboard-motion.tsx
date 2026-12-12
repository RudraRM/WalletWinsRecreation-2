import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, type ReactNode } from "react";
import { animate } from "framer-motion";

// Scope animation to a mounted tab. Newly loaded query results are animated too.
export function DashboardMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    if (!root.current || reduced) return;
    const seen = new WeakSet<Element>();
    const running: ReturnType<typeof animate>[] = [];
    const reveal = () => {
      const targets = root.current?.querySelectorAll(
        ".shadcn-card, [data-testid^='row-transaction'], [data-testid^='card-credit'], figure, [data-testid='where-to-optimize'] button, .spending-tile"
      ) ?? [];
      Array.from(targets).forEach((element, index) => {
        if (seen.has(element)) return;
        seen.add(element);
        running.push(animate(element as HTMLElement,
          { opacity: [0, 1], y: [14, 0] },
          { duration: .38, delay: Math.min(index * .035, .28), ease: "easeOut" }));
      });
    };
    reveal();
    const observer = new MutationObserver(reveal);
    observer.observe(root.current, { childList: true, subtree: true });
    return () => { observer.disconnect(); running.forEach(control => control.stop()); };
  }, [reduced]);
  return <motion.div ref={root} className="space-y-6"
    initial={reduced ? false : { opacity:0, y:12 }}
    animate={{opacity:1,y:0}} transition={{duration:.28}}>{children}</motion.div>;
}
