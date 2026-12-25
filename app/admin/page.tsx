import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminPortalHref } from "@/lib/superadmin-url";

export default async function LegacyAdminRedirectPage() {
  const hdrs = await headers();
  const host = hdrs.get("host");
  redirect(getAdminPortalHref("/superadmin", host));
}
