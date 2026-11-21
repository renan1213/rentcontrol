"use client";

import type { JSX } from "react";

import { useLayoutEffect, useRef } from "react";

type AnimatedNumberProps = {
  /** Value in reais for "currency", or a plain number for "integer". */
  value: number;
  format: "currency" | "integer";
  className?: string;
};

const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const integer = new Intl.NumberFormat("pt-BR");

function render(value: number, format: AnimatedNumberProps["format"]): string {
  return format === "currency" ? currency.format(value) : integer.format(Math.round(value));
}

export function AnimatedNumber({ value, format, className }: AnimatedNumberProps): JSX.Element {
  const ref = useRef<HTMLSpanElement>(null);
  const finalText = render(value, format);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || value === 0) {
      node.textContent = finalText;
      return;
    }
    const duration = 650;
    const start = performance.now();
    let frame = 0;
    node.textContent = render(0, format);
    const tick = (now: number): void => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      node.textContent = render(value * eased, format);
      if (t < 1) frame = requestAnimationFrame(tick);
      else node.textContent = finalText;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, format, finalText]);

  return (
    <span className={className}>
      {/* Screen readers always read the final value; the visual count-up is decorative. */}
      <span className="sr-only">{finalText}</span>
      <span ref={ref} aria-hidden="true">
        {finalText}
      </span>
    </span>
  );
}
