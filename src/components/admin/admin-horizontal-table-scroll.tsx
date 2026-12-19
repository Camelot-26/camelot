"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

export function AdminHorizontalTableScroll({
  children,
  label,
  className = "",
}: {
  children: ReactNode;
  label: string;
  className?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(0);
  const [max, setMax] = useState(0);

  useEffect(() => {
    const element = scroller.current;
    if (!element) return;
    const updateMax = () => setMax(Math.max(0, element.scrollWidth - element.clientWidth));
    updateMax();
    const observer = new ResizeObserver(updateMax);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={`admin-horizontal-table-scroll ${className}`}>
      <div
        aria-label={`${label}; scroll horizontally to see all columns`}
        className="admin-directory-table-wrap admin-horizontal-table-viewport"
        onScroll={(event) => setPosition(event.currentTarget.scrollLeft)}
        ref={scroller}
        role="region"
        tabIndex={0}
      >
        {children}
      </div>
      <div className="admin-horizontal-table-control">
        <label className="sr-only" htmlFor={`${className || "admin-table"}-scroll`}>{`Scroll ${label} horizontally`}</label>
        <input
          aria-label={`Scroll ${label} horizontally`}
          disabled={max === 0}
          id={`${className || "admin-table"}-scroll`}
          max={max}
          min={0}
          onChange={(event) => {
            const next = Number(event.currentTarget.value);
            setPosition(next);
            if (scroller.current) scroller.current.scrollLeft = next;
          }}
          type="range"
          value={Math.min(position, max)}
        />
      </div>
    </div>
  );
}
