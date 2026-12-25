const ADMIN_SUBDOMAIN = "admin";

export function stripPort(host?: string | null): string {
  return String(host || "")
    .trim()
    .toLowerCase()
    .replace(/:\d+$/, "");
}

export function isLocalOrIpHost(host?: string | null): boolean {
  const bare = stripPort(host);
  if (!bare) return true;
  if (bare === "localhost" || bare.endsWith(".localhost")) return true;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(bare)) return true;
  if (bare.startsWith("[") || bare.includes("::1")) return true;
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
  const normalized = superadminPath.startsWith("/superadmin")
    ? superadminPath
    : `/superadmin${superadminPath.startsWith("/") ? "" : "/"}${superadminPath}`;

  if (currentHost && isAdminHost(currentHost)) {
    const stripped = normalized.replace(/^\/superadmin/, "");
    return stripped || "/";
  }
  return normalized;
}
