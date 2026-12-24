# PR.md — Rashi Real Estate (Shree Tower) Production Architecture, UX Research & 3D Pipeline Specification

## 1. UX Research Findings (`agency-ux-researcher` Synthesis)

### Target Personas
1. **Guwahati Homebuyer (Family Decision-Maker, 32–52 yrs, Mobile-First):**
   - **Goal:** Verify RERA legality (`RERAA KM 183 OF 2023-2024`), compare 2 BHK vs. 3 BHK room dimensions in real sq ft/metres across Block A and Block B, and schedule an in-person Odalbakra site visit without calling blind.
   - **Previous Friction Points Diagnosed:**
     - Clicking Block B's 3D floorplan showed an inconsistent white-background cutout brochure next to Block A's connected top-down architectural floorplate.
     - ScrollMorph carousel cards drifted below the viewport bottom on tall and medium screens, appearing empty/vanished between scroll keyframes.
     - Exterior/interior 3D meshes relied on sharp unchamfered cubes rather than Blender-modeled architectural detailing.
     - Fixed mobile WhatsApp FAB clipped near the bottom-right `06` floor button at `scroll=0`.
2. **NRI / Investor (Desktop 1440px, Multi-Page Evaluator):**
   - **Goal:** Smoothly orbit the twin G+6 complex across daylight/twilight lighting, inspect architectural specs & connectivity (5 km from Dispur, Sabitri Bharali High School), and trust engineering quality before inquiring.

### Resolved UX Action Plan
- **Consistent Format Parity Across Wings:** Both Block A and Block B now render in matching top-down 3D architectural floorplate format (`/assets/floorplans/floorplan-typical-3d.webp` & `/assets/floorplans/block-b-floorplan-3d.webp`) backed by unified Cycles AO + Poly Haven PBR `.glb` models.
- **Persistent Zero-Deadzone Carousel (`ScrollMorphHero`):** Replaced vanishing vertical offset math with a **Centered 3D Arch Coverflow Carousel** (`opacity: 1` from entry, clean Prev/Next capsule controls, clickable pagination index, and crisp `rotateY(180deg)` specification flips).
- **Clear Mobile HUD Clearance:** Adjusted floor selector grid spacing (`pr-14 sm:pr-0` + compact mobile spacing) so the bottom-right WhatsApp FAB never obscures the `06` floor selector button on `390×844`.

---

## 2. 3D Modeling & GPU Rendering Architecture

### A. Local Blender 5.3 + MCP `1.0.3` Real Architectural `.glb` Pipeline
Instead of generating coarse boxes directly in Three.js, architectural assets are authored with **Blender 5.3** (`scripts/blender/`):
1. **`scripts/blender/build_shree_tower_exterior_glb.py` → `public/models/shree-tower-exterior.glb`**
   - Detailed twin G+6 architecture segmented into addressable hierarchy nodes (`Campus_Courtyard_Gate`, `BlockA_Floor_1..6`, `BlockA_Roof`, `BlockB_Floor_1..6`, `BlockB_Roof`).
   - Features Classical pediment gable roofs with ridge caps, fluted vertical pilasters with plinth bases and Doric capitals, deep beveled balcony decks with stainless stanchions & tinted glass balustrades, extruded window frames/sills/mullions, central lotus courtyard fountain, arched `shree TOWER` entrance canopy, white Ganesh Mandir temple with brass finial, and sculpted compound ashoka/palm trees.
   - Loaded into [ShreeTowerProceduralOrbit3D.tsx](file:///c:/Users/Ayush%20Sah/OneDrive/Documents/Websites/Rashi%20Real%20State/components/ShreeTowerProceduralOrbit3D.tsx) with Draco compression, retaining interactive per-floor raycasting, hover perimeter glow, fan-out floor separation, and day↔twilight interior parallax glass shaders.
2. **`scripts/blender/build_shree_tower_glb.py` → `public/models/block-a-floor.glb` & `public/models/block-b-floor.glb` + `public/assets/floorplans/block-b-floorplan-3d.webp`**
   - Upgraded furnishing generator producing curved/beveled living sofas with cylindrical timber legs & cushions, tufted beds with stitched throws & sconces, beveled dining sets with spindled chairs, granite L-kitchens with recessed stainless sinks & gooseneck taps, oval vessel vanities & shower cubicles, plus 2.40m corridor Block B top-down orthographic Cycles/Eevee render (`block-b-floorplan-3d.webp`) matched visually to Block A (`floorplan-typical-3d.webp`).

### B. Optional Kaggle Free T4x2 GPU Pipeline (`scripts/kaggle/`)
For heavyweight GPU workloads exceeding local Intel UHD graphics:
- **`scripts/kaggle/kaggle_shree_tower_gpu.py`** & **`scripts/kaggle/kernel-metadata.json`**:
  - Runs headless Blender Linux + CUDA/OptiX 256-sample Cycles 4K lightmap baking & cinematic turret renders on Kaggle's free T4 GPUs.
  - Supports OpenHiggsfield / Wan2.1 / LTX image-to-video drone orbit generation (`shree-tower-orbit.mp4`) and Hunyuan3D neural prop enrichment.

---

## 3. Motion, Three.js & Micro-Interaction Inventory (`ui-ux-pro-max` + `hallmark`)
| Surface / Component | Technology | Effect & Accessibility Guardrail |
| :--- | :--- | :--- |
| Global Buttons (`PillGlowButton`, `MagneticButton`) | CSS Keyframes + Pointer RAF + SVG | Magnetic cursor follow (`translate3d`), rotating champagne conic border-beam on hover, diagonal specular sheen sweep, arrow nudge, spring active press (`0.97`), crisp `:focus-visible` ring |
| Preloader (`ArchitecturalPreloader`) | Framer Motion | Framed hairline draw + official Rashi Real Estate logo scale reveal (`reducedMotion` safe) |
| Twin-Wing Exterior Hero (`TowerHeroInteractive`) | React + SVG Filters + CSS Compositor | Aspect-locked Day↔Twilight crossfade slider, per-window tungsten glow per hovered storey across Block A & Block B independently, floating 3D Floor Selector dialog |
| Dark Obsidian Showcase Bands (`ThreeSunMotesOverlay`) | Three.js WebGL | Subtle drifting champagne dust motes (`30 FPS`, desktop `>= 1024px`, `IntersectionObserver` pause) |
| Architectural Mosaic (`ScrollMorphHero`) | Framer Motion + Spring Physics | Centered 3D coverflow arch (never leaves viewport), scroll-linked horizontal fan, Prev/Next pill buttons, hover/tap 3D flip card (`rotateY: 180deg`) |
| Subpage Headers & Grids (`SubPageMotionHeader`, `AboutSection`) | GSAP ScrollTrigger + `useGSAP` | Scrubbed architectural blueprint parallax contours, staggered Bento reveals (`clearProps`, `prefers-reduced-motion: reduce`) |

---

## 4. Verification Acceptance Checklist
- [x] `DESIGN.md` at workspace root and `.stitch/DESIGN.md` synchronized.
- [x] `npx tsc --noEmit` passes with zero errors.
- [x] `npm run build` succeeds (`13/13` static pages generated).
- [x] `public/models/shree-tower-exterior.glb`, `block-a-floor.glb`, `block-b-floor.glb`, and `public/assets/floorplans/block-b-floorplan-3d.webp` generated cleanly via Blender `5.3` and verified.
- [x] `/shree-tower` Block A & Block B 3D floorplans share identical top-down format; 3D exterior defaults cleanly with rich architectural detailing.
- [x] Homepage `ScrollMorphHero` carousel remains visibly centered across desktop (`1440×900`) and mobile (`390×844`) with zero clipping or disappearing cards.
- [x] Animated border-beam & magnetic capsule buttons active across `/`, `/shree-tower`, `/about`, `/faqs`, `/contact`.
- [x] Zero console errors, zero 4xx/5xx network errors, and `0px` mobile horizontal overflow verified in Chromium + Cloudflare public tunnel active.
