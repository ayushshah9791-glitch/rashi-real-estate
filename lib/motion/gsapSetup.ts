"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CustomEase } from "gsap/CustomEase";
import { useGSAP } from "@gsap/react";

let registered = false;

export function ensureGsapRegistered() {
  if (typeof window === "undefined" || registered) return;
  gsap.registerPlugin(ScrollTrigger, CustomEase, useGSAP);
  CustomEase.create("editorial", "0.22,1,0.36,1");
  registered = true;
}

export function initSmoothScrollClock() {
  // Native scrolling + scoped ScrollTrigger/IntersectionObserver motion
  return () => {};
}

export { gsap, ScrollTrigger, useGSAP };
