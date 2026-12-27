import { useEffect, useRef, useState } from "react";

// Shows a number that counts up smoothly (0 -> value)
export default function CountUp({ value = 0, prefix = "", duration = 900 }) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const begin = from.current;
    const end   = Number(value) || 0;
    const start = performance.now();
    let raf;

    const tick = (now) => {
      const p     = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(begin + (end - begin) * eased));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        from.current = end;
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <>{prefix}{shown.toLocaleString("en-IN")}</>;
}