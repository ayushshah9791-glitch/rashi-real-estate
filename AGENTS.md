# CSS Unit & Styling Standards

When writing CSS, Tailwind utility classes, styled-components, or component styling, strictly enforce the following unit conventions:

1. **Font Sizes (`rem`)**:
   - Always specify font sizes in `rem` (e.g., `1rem`, `1.25rem`, `2.5rem`, or standard Tailwind rem scale `text-sm`, `text-base`, `text-2xl`, `text-[1.125rem]`).
   - Never use fixed `px` for body or heading font sizes.

2. **Layouts & Widths (`%`)**:
   - Use percentages (`%`) for layout containers, column widths, grid columns, and fluid component widths (e.g., `width: 100%`, `max-width: 90%`, `w-full`, `w-1/2`, `w-1/3`).
   - Keeps containers flexible and responsive across mobile, tablet, and widescreen.

3. **Borders & Shadows (`px`)**:
   - Always use `px` for border widths, border radii, and box-shadow offsets/blurs (e.g., `border: 1px solid ...`, `box-shadow: 0 4px 20px ...`, `border-[1px]`, `shadow-[0_4px_24px_rgba(...)]`).
   - Preserves sharp, non-distorted pixel-grid alignment.

4. **Full-Screen Sections (`vw` / `vh`)**:
   - Use `vw` (and `vh` / `dvh`) for full-screen hero backgrounds, full-bleed overlays, and immersive viewport sections (e.g., `width: 100vw`, `min-h-[100dvh]`, `min-h-[92vh]`).

5. **Button Padding (`em`)**:
   - Always use `em` for button vertical and horizontal padding (e.g., `padding: 0.6em 1.5em`, `py-[0.5em] px-[1.25em]`).
   - Ensures button padding automatically and proportionally adapts if the button font size changes.

## Architectural Guardrails & Enforcement Table

| Rule | Enforced By | Source of Truth / Fix |
| :--- | :--- | :--- |
| Exterior floor illumination must light real glass/balcony cutouts — never synthetic SVG ellipses or flat slab fills | `npm run verify:rules` ([repo-rules.test.mjs](tests/repo-rules.test.mjs)) | [lib/exteriorLighting.ts](lib/exteriorLighting.ts) |
| Never use invalid bare Tailwind background opacities (`/98`, `/92`, `/82`, `/12`, etc.) | `npm run verify:rules` ([repo-rules.test.mjs](tests/repo-rules.test.mjs)) | Standard scale (`/95`, `/90`) or `/[0.xx]` |
| `/shree-tower` must preserve React & WebGL crash recovery (`error.tsx`, `WebGL3DErrorBoundary`, `webglcontextlost`) | `npm run verify:rules` ([repo-rules.test.mjs](tests/repo-rules.test.mjs)) | [app/shree-tower/error.tsx](app/shree-tower/error.tsx) |
| All 6 floors of Block A & Block B window cutouts must maintain `>=78%` pixel lighting parity (no missing bedroom windows on any storey) | `npm run verify:rules` ([repo-rules.test.mjs](tests/repo-rules.test.mjs)) | Perspective column propagation across `F1..F6` in `shree-tower-*-lights.webp` |
| Walkthrough camera stays upright at human eye level (`fov <= 60`, explicit `rotation.z = 0`) | `npm run verify:rules` ([repo-rules.test.mjs](tests/repo-rules.test.mjs)) | [components/ShreeTowerUnified3D.tsx](components/ShreeTowerUnified3D.tsx) |
| Superadmin subdomain & protected portal access (`admin.<domain>` ↔ `/superadmin/*`) | [middleware.ts](middleware.ts) | `X-Robots-Tag: noindex, nofollow` + cookie session guard |
| Below-the-fold images maintain `loading="lazy"`, `decoding="async"`, and descriptive `alt` text | `npm run verify:rules` ([repo-rules.test.mjs](tests/repo-rules.test.mjs)) | Audited across `app/` and `components/` |
| Public CMS changes propagate immediately across reloads (`force-dynamic` + `revalidate = 0` in layout, `revalidatePath("/", "layout")` on publish/rollback/reset, L1-only cache on `cms:state:v1` without 30s Redis double-cache) | `npm run verify:rules` ([repo-rules.test.mjs](tests/repo-rules.test.mjs)) | [app/layout.tsx](app/layout.tsx), [app/api/superadmin/cms/route.ts](app/api/superadmin/cms/route.ts), [lib/cms.ts](lib/cms.ts) |
| Admin Studio loads once via `didInitRef` (no `siteCtx` hook dependency, zero polling `setInterval` on `/api/superadmin/cms`) | `npm run verify:rules` ([repo-rules.test.mjs](tests/repo-rules.test.mjs)) | [app/superadmin/portal/page.tsx](app/superadmin/portal/page.tsx) |
| All public interactive components (`TowerHeroInteractive`, `FloorUnitChoiceExplorer`, `FloatingWidgets`, `Navbar`, `ScheduleVisitModal`, `ConnectivitySection`) read live `useSiteData` CMS overrides | `npm run verify:rules` ([repo-rules.test.mjs](tests/repo-rules.test.mjs)) | [components/SiteDataProvider.tsx](components/SiteDataProvider.tsx) |
| Zero decorative colored/ping bullet dots (`w-1.5 h-1.5 rounded-full`, `w-2 h-2 rounded-full`, `animate-ping`) in public pages — always use semantic `lucide-react` icons | `npm run verify:rules` ([repo-rules.test.mjs](tests/repo-rules.test.mjs)) | Audited across `app/` and `components/` |
| Superadmin Studio covers EMI, RERA, Cookies, Team Photo Upload, Kanban CRM, and RBAC-protected n8n/WhatsApp/Instagram automation endpoints | `npm run verify:rules` ([repo-rules.test.mjs](tests/repo-rules.test.mjs)) | [app/superadmin/portal/page.tsx](app/superadmin/portal/page.tsx), [app/api/superadmin/automations/route.ts](app/api/superadmin/automations/route.ts), [app/api/webhooks/n8n/route.ts](app/api/webhooks/n8n/route.ts) |
| Exterior 3D & Hero lights shine strictly on hover (`hoveredTarget` / `hovered`), bot sitemaps (`/sitemap.xml`, `/sitemap.txt`) excluded from human Footer/Navbar, and Procedural 8-Stage section removed | `npm run verify:rules` ([repo-rules.test.mjs](tests/repo-rules.test.mjs)) | [components/Navbar.tsx](components/Navbar.tsx), [components/Footer.tsx](components/Footer.tsx), [components/TowerHeroInteractive.tsx](components/TowerHeroInteractive.tsx), [components/ShreeTowerUnified3D.tsx](components/ShreeTowerUnified3D.tsx) |
