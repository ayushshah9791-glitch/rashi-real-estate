#!/usr/bin/env node
/**
 * Rashi Real Estate — Standalone Rotating Admin Hash Calculator
 * Zero external dependencies; works anytime even months/years later.
 *
 * Usage:
 *   node scripts/admin-hash-calculator.mjs
 *   node scripts/admin-hash-calculator.mjs --date 2027-06-15
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const STEALTH_ROTATION_MS = 86_400_000;

function readSeedFromEnvFile() {
  const candidates = [
    path.join(process.cwd(), ".env.local"),
    path.join(process.cwd(), ".env"),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
    for (const raw of lines) {
      const m = raw.match(/^ADMIN_PORTAL_SEED\s*=\s*(.+)$/);
      if (m && m[1]?.trim()) {
        return m[1].trim().replace(/^["']|["']$/g, "");
      }
    }
  }
  return "";
}

function parseTargetDate(argv) {
  const idx = argv.indexOf("--date");
  if (idx !== -1 && argv[idx + 1]) {
    const parsed = new Date(`${argv[idx + 1]}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Invalid --date value: ${argv[idx + 1]} (expected YYYY-MM-DD)`);
    }
    return parsed;
  }
  return new Date();
}

function computeVaultHash(seed, daySlot) {
  return crypto
    .createHash("sha256")
    .update(`rashi-vault-v3:${seed}:${daySlot}`)
    .digest("hex")
    .slice(0, 24);
}

async function main() {
  const targetDate = parseTargetDate(process.argv.slice(2));
  let seed = process.env.ADMIN_PORTAL_SEED?.trim() || readSeedFromEnvFile();

  if (!seed) {
    const rl = readline.createInterface({ input, output });
    try {
      seed = (await rl.question("Enter private ADMIN_PORTAL_SEED: ")).trim();
    } finally {
      rl.close();
    }
  }

  if (!seed) {
    console.error("Error: ADMIN_PORTAL_SEED is required.");
    process.exit(1);
  }

  const nowMs = targetDate.getTime();
  const daySlot = Math.floor(nowMs / STEALTH_ROTATION_MS);
  const hash = computeVaultHash(seed, daySlot);
  const nextResetMs = (daySlot + 1) * STEALTH_ROTATION_MS;
  const remainingMin = Math.max(0, Math.round((nextResetMs - nowMs) / 60_000));

  console.log("\nRashi Real Estate — Rotating Admin Access URL");
  console.log("----------------------------------------------");
  console.log(`UTC Date       : ${targetDate.toISOString().slice(0, 10)} (slot ${daySlot})`);
  console.log(`Valid For      : ~${Math.floor(remainingMin / 60)}h ${remainingMin % 60}m until next UTC rotation`);
  console.log(`Production URL : https://rashi-real-estate.vercel.app/vault/${hash}`);
  console.log(`Localhost URL  : http://127.0.0.1:3000/vault/${hash}\n`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
