"use client";

import React, { useEffect, useRef, useState } from "react";

interface EditorialRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  variant?: "clip" | "fade-up";
}

export default function EditorialReveal({
  children,
  className = "",
  delay = 0,
  variant = "fade-up",
}: EditorialRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -36px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const initialTransform =
    variant === "clip" ? "translate3d(0, 22px, 0)" : "translate3d(0, 32px, 0)";

  return (
    <div
      ref={ref}
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translate3d(0, 0, 0)" : initialTransform,
        transitionProperty: "opacity, transform",
        transitionDuration: "680ms",
        transitionDelay: `${Math.round(delay * 1000)}ms`,
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
        willChange: visible ? "auto" : "opacity, transform",
      }}
    >
      {children}
    </div>
  );
}
