"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Small touches for the back office: numbers count up and gold bars grow in
 * when a screen opens. Respects the "reduce motion" setting.
 */
export function AdminMotion() {
  const pathname = usePathname();
  const search = useSearchParams();

  useEffect(() => {
    // No count-up for reduced motion or automated browsers (tests read the final numbers).
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.webdriver) return;
    const timer = window.setTimeout(() => {
      const numbers = document.querySelectorAll<HTMLElement>(
        ".portal-admin-content .admin-metric > strong, .portal-admin-content .tasks-summary article > strong",
      );
      numbers.forEach((el) => {
        const text = el.textContent ?? "";
        const match = text.match(/^(\D*)(\d[\d,]*)(.*)$/);
        if (!match || el.dataset.counted === text) return;
        const end = Number(match[2].replace(/,/g, ""));
        if (!Number.isFinite(end) || end === 0) return;
        el.dataset.counted = text;
        const start = performance.now();
        const step = (now: number) => {
          const k = Math.min(1, (now - start) / 800);
          const value = Math.round(end * (1 - Math.pow(1 - k, 3)));
          el.textContent = `${match[1]}${value.toLocaleString("en-US")}${match[3]}`;
          if (k < 1) requestAnimationFrame(step);
          else el.textContent = text;
        };
        requestAnimationFrame(step);
      });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [pathname, search]);

  // A small gold burst when a task is finished.
  useEffect(() => {
    const burst = () => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const x = window.innerWidth / 2;
      const y = window.innerHeight / 2;
      const colors = ["#c9a15d", "#f1d79d", "#8fc79b", "#5b1328"];
      for (let i = 0; i < 18; i += 1) {
        const piece = document.createElement("i");
        piece.className = "cm-burst";
        piece.style.left = `${x}px`;
        piece.style.top = `${y}px`;
        piece.style.background = colors[i % colors.length];
        document.body.appendChild(piece);
        const angle = Math.random() * Math.PI * 2;
        const reach = 50 + Math.random() * 70;
        piece
          .animate(
            [
              { transform: "translate(0, 0)", opacity: 1 },
              { transform: `translate(${Math.cos(angle) * reach}px, ${Math.sin(angle) * reach + 40}px) rotate(${reach * 4}deg)`, opacity: 0 },
            ],
            { duration: 750, easing: "cubic-bezier(.2,.7,.2,1)" },
          )
          .finished.then(() => piece.remove(), () => piece.remove());
      }
    };
    window.addEventListener("cm-burst", burst);
    return () => window.removeEventListener("cm-burst", burst);
  }, []);

  return null;
}
