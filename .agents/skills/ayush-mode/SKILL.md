---
name: ayush-mode
description: "Work in Ayush's style (/ayush-mode): monastic architectural luxury UI, strict CSS unit conventions, real calibrated 3D models & PBR textures, multi-page Next.js structure, 3-line mobile navigation, and full desktop/mobile browser + live tunnel verification."
disable-model-invocation: true
---

# Ayush mode

## Visual & UI Discipline

- Use a refined matte architectural palette (warm limestone `#F6F3EC`, matte obsidian `#111214`, champagne brass `#D4BE98` / `#8D7147`) paired with the site's actual brand logo (`public/assets/branding/logo.png`) on the preloader and navbar.
- Never ship generic AI-looking UI: avoid sharp unstyled rectangle buttons, muddy multi-stop text/button gradients, washed-out contrast, or unrequested decorative placeholders. Prefer full-capsule (`rounded-full`) interactive pills, smooth scroll motion, and skeleton loading states (`ArchitecturalSkeleton`).
- Expose dedicated sub-pages (`/shree-tower`, `/projects`, `/amenities`, `/gallery`, `/about`, `/faqs`, `/blog`, `/contact`) directly in top navigation and the footer rather than collapsing every section onto one long page.
- Use a classic 3-line hamburger icon (`≡`) for the mobile menu toggle and keep mobile viewports strictly at `0px` horizontal overflow.

## Strict CSS Units

- Font sizes: `rem`
- Containers & column widths: `%`
- Borders, shadows & card radii: `px`
- Full-screen sections: `vw` / `vh` (`svh` / `dvh`)
- Button padding: `em`

## 3D, Blender & Walkthrough Rules

- Never replace real exterior buildings with flat photo-pasted cubes or low-detail toy primitives. Model full twin-wing exteriors in Blender with Principled BSDF PBR maps (`Base Color`, Non-Color `Roughness`, Non-Color `Normal`), world-scale Box/Cube UVs, subtle edge bevels + Shade Smooth, and baked crevice Ambient Occlusion (`COLOR_0`), exported as Draco + WebP `.glb`.
- Unite exterior orbit, real calibrated architectural floorplans (`house.json`), and eye-level walkthrough inside one single WebGL canvas without GPU-stalling real-time shadow maps or redundant post-processing passes.
- Preserve authentic twin-wing parity (`Block A` vs `Block B` separate layouts, never merging into one floorplan).
- Walkthrough drag-to-look must use Screen-Grab Pan (`yaw += dx`, `pitch -= dy`) identically on mouse and touch, alongside a responsive mobile virtual thumbstick (`#unified-walk-joy`) and sliding wall collisions.

## Verification & Delivery

- Always run `npx tsc --noEmit` and `npm run build` cleanly after edits.
- Verify rendered desktop (`1440×900`) and mobile (`390×844` touch) screenshots in real Chromium (never skip visual inspection of UI, 3D exteriors, and mobile controls).
- Expose the verified production build over a public Cloudflare quick tunnel alongside the local server URL and confirm HTTP `200`.
