---
name: ayush-mode
description: "Work in Ayush's style (/ayush-mode): monastic luxury UI, CSS unit discipline, real PBR 3D & upright human walkthrough physics, 32-item engineering bar, admin.<domain> Superadmin CMS architecture, full SEO/AEO/GEO, and localhost-verified delivery."
---

# Personal Working Mode

Follow these conventions across all tasks alongside workspace `AGENTS.md` invariants and CSS rules.

## Visual & CSS Unit Standards

- **Font sizes:** `rem` only (never fixed `px` for body or headings).
- **Layouts & widths:** `%` (`w-[100%]`, `max-w-[90%]`) for responsive fluidity.
- **Borders, radii & shadows:** `px` (`border-[1px]`, `rounded-[24px]`, crisp shadow offsets).
- **Full-screen sections:** `vw` and `vh`/`dvh` (`w-[100vw]`, `min-h-[100dvh]`).
- **Button padding:** `em` (`py-[0.6em] px-[1.4em]`) using full capsule or subtle luxury surfaces—avoid sharp flat rectangles, muddy gradients, or AI-generic mock filler.
- **Navigation & Mobile:** Multi-page dedicated routes with a classic 3-line hamburger menu (`≡`), `0px` horizontal overflow (`scrollWidth <= innerWidth`), `alt` text on every image, and `loading="lazy"` + `decoding="async"` on all below-the-fold images. Expose all calculators, RERA disclosures, legal pages, and 3D tools in top navigation (`More` drawer/dropdown), mobile menu, and homepage action docks rather than hiding them.
- **Anti-Slop Iconography:** Never use decorative colored dots, pulsing dots (`animate-ping`), or generic Unicode emojis on user pages. Always pair chips and bullets with meaningful `lucide-react` architectural/domain icons in Obsidian-Champagne contrast.

## Superadmin URL & Editable CMS Convention

- Follow the `admin.<domain>` subdomain architecture (`middleware.ts` rewrites `admin.<domain>/*` to `/superadmin*` with `X-Robots-Tag: noindex, nofollow`, while `/superadmin` on non-admin production domains redirects `308` to `https://admin.<domain>/`).
- Always preserve `/superadmin` (Sign-In with Email/Key + Password + SVG Captcha) → `/superadmin/portal` (Full CMS, Kanban Buyer CRM, n8n/WhatsApp/Instagram/AI Qualification Automations, EMI/RERA/Procedural3D Config, DPDP Rights, Growth SEO/AEO/GEO, Health Telemetry) → `/superadmin/forgot-password`.
- Keep all public frontend visuals identical while backing brand info, units, FAQs, blogs, testimonials, EMI slabs, RERA statutory blocks, cookies/DPDP disclosures, feature visibility toggles, `img2threejs` procedural 3D settings, and image `alt` texts by a live dynamic CMS store (Redis L2 + synchronous L1 memory + local JSON fallback). Keep webhook secrets and API keys server-only behind authenticated `/api/superadmin/*` routes.

## 3D, Real Botanical Trees & Human Walkthrough Physics

- Model exterior twins and compounds in Blender with Principled BSDF PBR maps (`Base Color`, Non-Color `Roughness`, `Normal`), beveled edges + Shade Smooth, baked BVH/Cycles AO (`COLOR_0`), instancing, water shader, emissive floor lights, particles, and ACES color grading, exported as Draco + WebP `.glb`.
- **Real Botanical Trees:** Never ship cylindrical "lamp-post" poles or flat plastic spheres. Build multi-branch curved woody trunks/boughs (`tree_bark` PBR maps) paired with alpha-cutout (`CLIP`/`MASK`) feathered palm fronds and broadleaf foliage cluster cards (`foliage_leaf`, `palm_frond` PBR maps), extending surroundings from the front road to rear property border.
- **Upright Human Walkthrough (`vaakro`):** Never ship a tilted wide-angle floor-facing view (`fov=68` looking downward). Lock eye-level `1.62m`, natural 35mm architectural `fov <= 54°`, horizon-level `pitch ≈ 0°`, explicit `camera.rotation.z = 0`, damped acceleration/friction velocity, circle-AABB wall sliding, and keep real surrounding road/courtyard/trees aligned outside every balcony.

## 32-Item Production Engineering Bar

### Speed & Efficiency
1. Shared Redis L2 cache with L1 LRU fallback on hot/static reads and immediate invalidation on writes.
2. Debounce search inputs before filtering/fetching.
3. Add `loading="lazy"` and `decoding="async"` on every below-the-fold image plus meaningful `alt` text.
4. Serve WebP assets cleanly (`public/assets` & `public/textures/pbr`).
5. Paginate list/log APIs (`page`, `limit`, `total`, `hasNext`/`hasPrev`).
6. Eliminate N+1 queries using `O(1)` indexed lookup maps and pre-sorted/grouped collections.
7. Enable Brotli and gzip compression (`compress: true`) plus explicit `Cache-Control` headers.

### Interface Quality
8. Card-matched skeleton loaders (`ArchitecturalSkeleton`) during async hydration.
9. Optimistic UI updates before server response with clean rollback and error notices on failure.
10. Explicit image/container sizing and local `@fontsource` swap fonts to eliminate CLS.
11. Zero horizontal overflow on mobile (`390×844`) and desktop (`1440×900`).
12. Helpful empty states with direct recovery actions.
13. Smooth GPU transitions respecting `prefers-reduced-motion: reduce`.

### Security, India Legal & SEO/AEO/GEO
14. Scrypt/Argon2id-compatible constant-time credential verification (`timingSafeEqual` for server keys, hashed stored credentials).
15. Never expose private keys/tokens on client bundles; keep credentials server-only.
16. Enforce RBAC (`public` vs `sales-admin` vs `superadmin`) across APIs and admin routes.
17. Strict input validation and parameterized/sanitized serialization.
18. Sliding-window rate limiting + SVG CAPTCHA guards on auth, booking, and privacy-rights routes.
19. Set `HttpOnly`, `SameSite=Lax`, and `Secure` session cookies over HTTPS.
20. Enforce India DPDP Act 2023 (under-18 consent rule, explicit form consent checkboxes, named Grievance Officer, `/privacy-rights` self-service DSR queue) and state RERA disclosures (Carpet Area vs SBUA, regulator link).
21. Publish `/sitemap.xml`, `/sitemap.txt`, user `/sitemap`, `/llms.txt`, `/llms-full.txt`, `/agent-permissions.json`, `robots.txt` AI crawler rules, and full Schema.org JSON-LD (`Organization`/`LocalBusiness`, `FAQPage`, `Article`, `BreadcrumbList`).

### Scalability & Reliability
22. Stateless request handlers persisted to cloud Redis/DB + object storage.
23. Defer heavy notifications/email/webhook work cleanly behind `runWithCircuitBreaker` + `AbortSignal.timeout`.
24. Lightweight zero-DB `/api/health/live` liveness probe and rolling p50/p95/p99 latency `/api/health` endpoint.
25. Idempotency-Key deduplication on mutating booking/inquiry/CMS routes.
26. Automated test coverage for rules, indexes, caching, APIs, auth guards, and compliance endpoints.
27. Propagate W3C `traceparent` tracing headers and emit structured JSON logs without leaking PII/secrets.
28. Keep deployments held on localhost until user review approves pushing to `main` / Vercel (strictly under `ayushshah9791-glitch`).
