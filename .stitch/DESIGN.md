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
- **Editorial Accent Serif (`--font-serif`):** `Instrument Serif` (normal & italic, weight `400`) — expressive residence titles and narrative headlines.
- **Technical Monospace (`--font-mono`):** `JetBrains Mono` (weights `400`, `500`, `600`) — RERA registration `RERAA KM 183 OF 2023-2024`, unit SQFT, room dimensions, and floor selectors (`tabular-nums`).

---

## 4. Strict CSS Unit Governance (Project & Global Standard)
1. **Font sizes (`rem`)**: Every typographic size uses `rem` (`0.6875rem` up to `4.25rem`).
2. **Layouts & widths (`%`)**: Fluid `%` container and column widths (`w-[100%]`, `w-1/2`, `max-w-[1440px]`).
3. **Borders & shadows (`px`)**: Hairline borders (`1px`), rounded geometry (`16px`–`28px` cards, `9999px` capsules), and soft depth shadows (`px`).
4. **Full-viewport bands (`vw` / `vh` / `dvh`)**: Full-bleed heroes & pinned story bands use `100dvh` / `svh`.
5. **Button padding (`em`)**: All clickable pills scale proportionally via `em` padding (`py-[0.72em] px-[1.6em]`).

---

## 5. Motion, Three.js & Animated UI System
1. **Blender-Authored Architectural `.glb` Pipeline (`/shree-tower`):**
   - Exterior (`public/models/shree-tower-exterior.glb`) & Interiors (`public/models/block-a-floor.glb`, `block-b-floor.glb`).
2. **WebGL Ambient Light Field (`ThreeSunMotesOverlay`):** Lightweight desktop Three.js additive particles inside dark obsidian bands.
3. **Animated Capsule Buttons (`PillGlowButton`, `MagneticButton`):** Pointer magnetic pull, rotating border-beam sweep on hover, specular sheen sweep, arrow nudge, and spring scale feedback.
4. **Scroll & Interactive Choreography (`ScrollMorphHero`):** Centered 3D Coverflow Arch Carousel always clearly visible inside the viewport (`y ≈ 55%`) with interactive Prev/Next pills and hover/tap 3D flip.
