import { NextRequest, NextResponse } from "next/server";
import { authorizeSuperadminRequest } from "@/lib/server/ops";

export async function GET(req: NextRequest) {
  const auth = await authorizeSuperadminRequest(req);
  if (!auth.authorized) {
    if (req.nextUrl.searchParams.get("passive") === "1") {
      return NextResponse.json(
        { ok: false, authenticated: false },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }
    return NextResponse.json({ ok: false, authenticated: false }, { status: 401 });
  }
  return NextResponse.json(
    { ok: true, authenticated: true, role: auth.role, email: auth.email },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
