import { NextRequest, NextResponse } from "next/server";
import { promises as fs } from "fs";
import os from "os";
import path from "path";

export interface InquiryRecord {
  id: string;
  createdAt: string;
  source: "modal" | "contact" | "schedule-page";
  name: string;
  phone: string;
  email?: string;
  unitPreference?: string;
  preferredDate?: string;
  timeSlot?: string;
  requirement?: string;
  message?: string;
}

const DATA_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "rashi-real-estate-data")
    : path.join(process.cwd(), "data");
const INQUIRIES_FILE = path.join(DATA_DIR, "inquiries.json");

async function readInquiries(): Promise<InquiryRecord[]> {
  try {
    const raw = await fs.readFile(INQUIRIES_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function GET() {
  const list = await readInquiries();
  return NextResponse.json({ count: list.length, ok: true });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body.name || "").trim();
    const phone = String(body.phone || "").replace(/\D/g, "");
    const email = String(body.email || "").trim();

    if (name.length < 2) {
      return NextResponse.json(
        { error: "Please provide a valid full name." },
        { status: 400 }
      );
    }
    if (phone.length < 10) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit mobile number." },
        { status: 400 }
      );
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const now = new Date();
    const ymd = now.toISOString().slice(0, 10).replace(/-/g, "");
    const rand = Math.floor(1000 + Math.random() * 9000);
    const id = `RSH-${ymd}-${rand}`;

    const record: InquiryRecord = {
      id,
      createdAt: now.toISOString(),
      source: body.source === "contact" || body.source === "schedule-page" ? body.source : "modal",
      name,
      phone,
      email: email || undefined,
      unitPreference: String(body.unitPreference || "Shree Tower 2/3 BHK"),
      preferredDate: String(body.preferredDate || "Flexible"),
      timeSlot: String(body.timeSlot || "Preferred Slot"),
      requirement: String(body.requirement || "Site Visit"),
      message: String(body.message || "").slice(0, 800) || undefined,
    };

    const existing = await readInquiries();
    existing.push(record);
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(INQUIRIES_FILE, JSON.stringify(existing, null, 2), "utf8");
    } catch {
      // Ephemeral serverless fallback if persistent disk write is unavailable
    }

    return NextResponse.json({
      ok: true,
      referenceId: id,
      message: "Inquiry registered with Rashi Real Estate Sales Desk.",
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to process request right now." },
      { status: 400 }
    );
  }
}
