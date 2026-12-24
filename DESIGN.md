# DESIGN.md — Rashi Real Estate (Shree Tower, Odalbakra, Guwahati)

**Locked Visual & Interactive System (Canonical Reference)**

---

## 1. Aesthetic Direction & Brand Essence
**Monastic Architectural Luxury** — rooted in quiet physical permanence: warm brushed limestone surfaces (`#F6F3EC`), matte obsidian architectural stages (`#111214`), pure alabaster gallery planes (`#FFFFFF`), champagne brass highlights (`#D4BE98` / `#B59461`), and Rashi Real Estate's official burnt-orange brand identity (`/assets/branding/logo.png`).

---

## 2. Semantic Color Tokens (`:root`)
| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `--bg-alabaster` | `#F6F3EC` | Primary editorial page canvas & frosted scrolled navbar (`bg-[#F6F3EC]/95`) |
| `--bg-stone` | `#EBE6DC` | Secondary warm stone bands, spec pills, subtle surface separation |
| `--bg-card` | `#FFFFFF` | High-contrast gallery cards, alabaster hero CTA pills |
| `--bg-emerald` | `#111214` | Matte obsidian architectural stages, hero canvas base, preloader/footer |
| `--bg-emerald-elevated` | `#181A1E` | Secondary dark cards, inspector drawers, telemetry rails |
| `--ink-emerald` | `#111214` | Primary ink on limestone / alabaster (WCAG AAA contrast >= 14:1) |
| `--ink-muted` | `#5A5D64` | Secondary body copy, architectural descriptions (WCAG AA >= 5.8:1) |
| `--bronze` | `#B59461` | Hairline metallic rules, rotating border-beam glints |
| `--bronze-light` | `#D4BE98` | Evening glow accents, active floor indicators, focus rings |
| `--bronze-ink` | `#8D7147` | Aged bronze accent ink on light limestone (`>= 4.6:1` AA) |

---

## 3. Typography System
- **Display & UI Sans (`--font-sans`):** `Albert Sans` (weights `300`, `400`, `500`, `600`, tight display tracking `-0.025em`) — architectural legibility.
- **Editorial Accent Serif (`--font-serif`):** `Instrument Serif` (normal & italic, weight `400`) — expressive residence titles and narrative headlines (used cleanly on full display headings or dedicated poetic phrases, never mixed awkwardly mid-sentence without clear visual hierarchy).
- **Technical Monospace (`--font-mono`):** `JetBrains Mono` (weights `400`, `500`, `600`) — RERA registration `RERAA KM 183 OF 2023-2024`, unit SQFT, room dimensions, and floor selectors (`tabular-nums`).

---

## 4. Strict CSS Unit Governance (Project & Global Standard)
1. **Font sizes (`rem`)**: Every typographic size uses `rem` (`0.6875rem` up to `4.25rem`). Zero `px` font sizes.
2. **Layouts & widths (`%`)**: Fluid `%` container and column widths (`w-[100%]`, `w-1/2`, `max-w-[1440px]`). Never rely on raw `100vw` without `overflow-x: clip`.
3. **Borders & shadows (`px`)**: Hairline borders (`1px`), rounded geometry (`16px`–`28px` cards, `9999px` capsules), and soft depth shadows (`px`).
4. **Full-viewport bands (`vw` / `vh` / `dvh`)**: Full-bleed heroes & pinned story bands use `100dvh` / `svh`.
5. **Button padding (`em`)**: All clickable pills scale proportionally via `em` padding (`py-[0.72em] px-[1.6em]`).

---

## 5. Motion, Three.js & Animated UI System
1. **Blender-Authored Architectural `.glb` Pipeline (`/shree-tower`):**
   - **Exterior (`public/models/shree-tower-exterior.glb`):** True Blender-authored twin-wing architectural mesh with classical pediment roofs, fluted pilasters, capitals/bases, recessed balcony railings, mullioned window frames, arched entrance gate, tiered lotus fountain, Ganesh Mandir temple, and perimeter landscaping. Individually keyed floor meshes enable interactive hover highlight, fan-lift floor separation, and day↔night shader transition.
   - **Interiors (`public/models/block-a-floor.glb`, `block-b-floor.glb`):** Unified, Cycles-baked AO + Poly Haven PBR furnished apartment floorplates with rounded/beveled sofas, tufted beds with lit sconces, marble dining sets, stainless kitchen sinks/appliances, and bathroom vanities.
2. **WebGL Ambient Light Field (`ThreeSunMotesOverlay`):**
   - Lightweight desktop Three.js additive particle motes layered gently inside dark obsidian architectural stages (`30 FPS` throttled, paused offscreen, disabled below `1024px` and under `prefers-reduced-motion: reduce`).
3. **Animated Capsule Buttons (`PillGlowButton`, `MagneticButton`):**
   - Smooth pointer magnetic attraction (`translate3d`), rotating conic-gradient champagne border-beam highlight on hover, diagonal specular sheen sweep, arrow translation nudge (`translate-x-1`), and spring tactile scale compression (`0.97`).
4. **Scroll & Interactive Choreography (`ScrollMorphHero`, `StoneHouseScrollHero`, `Navbar`):**
   - **`ScrollMorphHero` (Centered 3D Arch Coverflow Carousel):** Always visible inside the centered sticky stage (`y ≈ 55%` below headline), smooth horizontal fan & depth scale, hover/tap 3D `rotateY(180deg)` keypoint card flip, Prev/Next pill arrows, and pagination indicators. Zero off-screen disappearing math.
   - **Unified Format Parity:** Both Block A and Block B feature matching top-down 3D architectural plates (`/assets/floorplans/floorplan-typical-3d.webp` and `/assets/floorplans/block-b-floorplan-3d.webp`) alongside unified `.glb` cutaway viewers.

---

## 6. Accessibility & Hallmark Compliance Floor
- Zero `transition: all` declarations; animate only `transform`, `opacity`, `background-color`, `border-color`, `color`, `box-shadow`.
- `overflow-x: clip` on `html` and `body`.
- `minmax(0, 1fr)` on all image-bearing grid tracks.
- Instant crisp `:focus-visible` outline (`#D4BE98` / `#B59461`) on every interactive control.
- Explicit `prefers-reduced-motion: reduce` support across GSAP, Framer Motion (`<MotionConfig reducedMotion="user">`), CSS keyframes, and Three.js shaders.
