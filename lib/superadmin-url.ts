const ADMIN_SUBDOMAIN = "admin";

export function stripPort(host?: string | null): string {
  const trimmed = String(host || "").trim().toLowerCase();
  if (!trimmed || /[\s@/?#\\]/.test(trimmed)) return "";
  if (trimmed === "::1" || trimmed === "::ffff:127.0.0.1") return trimmed;
  if (trimmed.startsWith("[")) {
    const endIdx = trimmed.indexOf("]");
    if (endIdx === -1) return "";
    const after = trimmed.slice(endIdx + 1);
    if (after && !/^:\d+$/.test(after)) return "";
    return trimmed.slice(1, endIdx);
  }
  if (/^[0-9a-f:]+$/i.test(trimmed) && trimmed.includes(":")) {
    return trimmed;
  }
  return trimmed.replace(/:\d+$/, "");
}

function isPrivateOrLoopbackIpv4(host: string): boolean {
  const parts = host.split(".");
  if (parts.length !== 4) return false;
  const nums = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : -1));
  if (nums.some((n) => n < 0 || n > 255)) return false;
  const [a, b] = nums;
  if (a === 127 || a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}

export function isLocalOrIpHost(host?: string | null): boolean {
  const raw = String(host || "").trim().toLowerCase();
  if (!raw) return true;
  if (/[\s@/?#\\]/.test(raw)) return false;
  const bare = stripPort(raw);
  if (!bare) return false;
  if (bare === "localhost" || bare.endsWith(".localhost")) return true;
  if (isPrivateOrLoopbackIpv4(bare)) return true;
  if (bare === "::1" || bare === "::ffff:127.0.0.1" || /^(fc|fd|fe80)[0-9a-f:]*$/i.test(bare)) {
    return true;
  }
  return false;
}

export function getBareHost(host?: string | null): string {
  const clean = stripPort(host);
  if (!clean) return "";
  if (clean.startsWith(`${ADMIN_SUBDOMAIN}.`)) {
    return clean.slice(ADMIN_SUBDOMAIN.length + 1);
  }
  if (clean.startsWith("www.")) {
    return clean.slice(4);
  }
  return clean;
}

export function isAdminHost(host?: string | null): boolean {
  const clean = stripPort(host);
  return clean.startsWith(`${ADMIN_SUBDOMAIN}.`);
}

export function getAdminSubdomainHost(host?: string | null): string {
  const bare = getBareHost(host);
  if (!bare || isLocalOrIpHost(bare)) return host || "localhost:3005";
  return `${ADMIN_SUBDOMAIN}.${bare}`;
}

/**
 * Resolves the canonical URL for superadmin routes:
 *  - On `admin.<domain>`: `/superadmin/portal` -> `/portal`, `/superadmin` -> `/`
 *  - On localhost / preview IP hosts: keeps `/superadmin` paths directly
 */
export function getAdminPortalHref(
  superadminPath: string,
  currentHost?: string | null
): string {
  const rawClean = String(superadminPath || "/superadmin")
    .trim()
    .replace(/[\u0000-\u001F\u007F\\]/g, "")
    .replace(/^[a-zA-Z][a-zA-Z0-9+.-]*:/, "");
  const singleSlashed = "/" + rawClean.replace(/^\/+/, "");
  const isSuperadminSegment =
    singleSlashed === "/superadmin" || singleSlashed.startsWith("/superadmin/");
  const normalized = isSuperadminSegment
    ? singleSlashed
    : singleSlashed === "/"
      ? "/superadmin"
      : `/superadmin${singleSlashed}`;

  if (currentHost && isAdminHost(currentHost)) {
    const stripped = normalized.replace(/^\/superadmin(?=\/|$)/, "").replace(/^\/+/, "/");
    return stripped || "/";
  }
  return normalized;
}
