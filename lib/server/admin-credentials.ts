import crypto from "crypto";
import path from "path";
import { SESSION_VER_REDIS_KEY } from "@/lib/edge-session";
import {
  logStructured,
  safeTimingEqual,
  sendResendEmail,
} from "@/lib/server/ops";
import {
  claimRedisOnceKey,
  getDataDir,
  hasRedisConfigured,
  incrRedisCounter,
  readJsonFileStrict,
  readRedisKey,
  runWithFileLock,
  writeJsonFileAtomic,
  writeRedisKey,
} from "@/lib/server/redis";

export interface PendingOtpChallenge {
  id: string;
  otpHash: string;
  exp: number;
  attemptsLeft: number;
}

export interface StoredAdminCredentials {
  email: string;
  recoveryEmail: string;
  passwordHash: string | null;
  backupCodeHashes: string[];
  backupCodesUsed: Set<string>; // Track one-time use
  backupCodeRotatedAt: number; // Track rotation date
  backupCodeExpiresAt: number; // Auto-rotate after 90 days
  sessionVersion: number;
  pendingOtp: PendingOtpChallenge | null;
  passwordResetAuditLog: Array<{
    timestamp: number;
    ip: string;
    method: "otp" | "backup-code";
    success: boolean;
  }>;
  lastPasswordResetAt: number;
  updatedAt: string;
}

const REDIS_CREDS_KEY = "rashi:admin:creds:v1";
const CREDS_FILE = path.join(getDataDir(), "admin-credentials.json");

const SCRYPT_N = 32768;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_MAXMEM = 64 * 1024 * 1024;
const KEYLEN = 64;
const MAX_CONCURRENT_SCRYPT = 4;
const DUMMY_SCRYPT_SALT = "00112233445566778899aabbccddeeff";

const MAX_FAILED_AUTH = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const LOCKOUT_MAX_LOCAL = 1000;
const localLockouts = new Map<string, { fails: number; lockedUntil: number }>();

let activeScrypt = 0;
const scryptWaiters: Array<() => void> = [];

async function withScryptSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeScrypt >= MAX_CONCURRENT_SCRYPT) {
    await new Promise<void>((resolve) => scryptWaiters.push(resolve));
  }
  activeScrypt++;
  try {
    return await fn();
  } finally {
    activeScrypt--;
    const next = scryptWaiters.shift();
    if (next) next();
  }
}

export { safeTimingEqual };

function lockoutRedisKey(scope: string, identifier: string): string {
  const digest = crypto.createHash("sha256").update(`${scope}:${identifier}`).digest("hex").slice(0, 24);
  return `rashi:lockout:${digest}`;
}

export async function checkAuthLockout(
  scope: string,
  identifier: string
): Promise<{ locked: boolean; retryAfterSec: number }> {
  const key = lockoutRedisKey(scope, identifier.trim().toLowerCase());
  const now = Date.now();
  const fromRedis = await readRedisKey<{ fails: number; lockedUntil: number }>(key);
  if (fromRedis && typeof fromRedis.lockedUntil === "number" && fromRedis.lockedUntil > now) {
    return { locked: true, retryAfterSec: Math.ceil((fromRedis.lockedUntil - now) / 1000) };
  }
  const mem = localLockouts.get(key);
  if (mem && mem.lockedUntil > now) {
    return { locked: true, retryAfterSec: Math.ceil((mem.lockedUntil - now) / 1000) };
  }
  return { locked: false, retryAfterSec: 0 };
}

export async function recordAuthFailure(scope: string, identifier: string): Promise<void> {
  const key = lockoutRedisKey(scope, identifier.trim().toLowerCase());
  const now = Date.now();
  const lockTtlSec = Math.ceil(LOCKOUT_MS / 1000);
  const ttlSec = lockTtlSec + 60;
  const existing = (await readRedisKey<{ fails: number; lockedUntil: number }>(key)) ||
    localLockouts.get(key) || { fails: 0, lockedUntil: 0 };
  if (existing.lockedUntil > now) return;
  const atomicFails = await incrRedisCounter(`${key}:cnt`, ttlSec);
  const nextFails = atomicFails ?? existing.fails + 1;
  const lockedUntil = nextFails >= MAX_FAILED_AUTH ? now + LOCKOUT_MS : 0;
  const nextState = { fails: lockedUntil ? 0 : nextFails, lockedUntil };
  if (localLockouts.size >= LOCKOUT_MAX_LOCAL) {
    const oldest = localLockouts.keys().next().value;
    if (oldest) localLockouts.delete(oldest);
  }
  localLockouts.set(key, nextState);
  await writeRedisKey(key, nextState, lockedUntil ? lockTtlSec : ttlSec);
  if (lockedUntil) {
    await writeRedisKey(`${key}:cnt`, 0, 1);
  }
}

export async function clearAuthFailures(scope: string, identifier: string): Promise<void> {
  const key = lockoutRedisKey(scope, identifier.trim().toLowerCase());
  localLockouts.delete(key);
  await Promise.all([
    writeRedisKey(key, { fails: 0, lockedUntil: 0 }, 1),
    writeRedisKey(`${key}:cnt`, 0, 1),
  ]);
}

export function validateStrongPassword(password: string): string | null {
  if (typeof password !== "string" || password.length < 10) {
    return "Password must be at least 10 characters long.";
  }
  if (password.length > 128) {
    return "Password must be 128 characters or fewer.";
  }
  if (password !== password.trim()) {
    return "Password cannot start or end with whitespace.";
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return "Include at least one uppercase letter, one lowercase letter, and one number.";
  }
  return null;
}

export async function hashSecretScrypt(secret: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = await withScryptSlot(
    () =>
      new Promise<Buffer>((resolve, reject) => {
        crypto.scrypt(
          secret,
          salt,
          KEYLEN,
          { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: SCRYPT_MAXMEM },
          (err, key) => (err ? reject(err) : resolve(key))
        );
      })
  );
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt}$${derived.toString("hex")}`;
}

export async function verifySecretScrypt(candidate: string, encodedHash: string): Promise<boolean> {
  const parts = encodedHash.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = parts[4];
  const expectedHex = parts[5];
  if (
    !salt ||
    !expectedHex ||
    !Number.isInteger(N) ||
    !Number.isInteger(r) ||
    !Number.isInteger(p) ||
    N < 1024 ||
    N > 65536 ||
    r < 1 ||
    r > 16 ||
    p < 1 ||
    p > 4
  ) {
    return false;
  }
  try {
    const derived = await withScryptSlot(
      () =>
        new Promise<Buffer>((resolve, reject) => {
          crypto.scrypt(
            candidate,
            salt,
            KEYLEN,
            { N, r, p, maxmem: SCRYPT_MAXMEM },
            (err, key) => (err ? reject(err) : resolve(key))
          );
        })
    );
    const expectedBuf = Buffer.from(expectedHex, "hex");
    return derived.length === expectedBuf.length && crypto.timingSafeEqual(derived, expectedBuf);
  } catch {
    return false;
  }
}

function getDefaultCredentials(): StoredAdminCredentials {
  const configuredEmail = (
    process.env.SUPERADMIN_EMAIL?.trim() || "info@rashirealestate.com"
  ).toLowerCase();
  const recoveryEmail = (
    process.env.ADMIN_RECOVERY_EMAIL?.trim() ||
    process.env.ADMIN_NOTIFY_EMAIL?.trim() ||
    configuredEmail
  ).toLowerCase();
  return {
    email: configuredEmail,
    recoveryEmail,
    passwordHash: process.env.SUPERADMIN_PASSWORD_HASH?.trim() || null,
    backupCodeHashes: [],
    sessionVersion: 1,
    pendingOtp: null,
    updatedAt: new Date(0).toISOString(),
  };
}

function normalizeCreds(raw: Partial<StoredAdminCredentials>): StoredAdminCredentials {
  return {
    ...getDefaultCredentials(),
    ...raw,
    backupCodeHashes: Array.isArray(raw.backupCodeHashes) ? raw.backupCodeHashes : [],
    sessionVersion:
      typeof raw.sessionVersion === "number" && raw.sessionVersion >= 1
        ? raw.sessionVersion
        : 1,
  };
}

export async function readAdminCredentials(): Promise<StoredAdminCredentials> {
  const { readRedisKeyStrict } = await import("@/lib/server/redis");
  const redisRes = await readRedisKeyStrict<StoredAdminCredentials>(REDIS_CREDS_KEY);
  if (hasRedisConfigured() && !redisRes.ok) {
    throw new Error("Admin credentials store temporarily unavailable (Redis).");
  }
  if (redisRes.found && redisRes.data && typeof redisRes.data === "object") {
    return normalizeCreds(redisRes.data);
  }
  const fileRes = await readJsonFileStrict<Partial<StoredAdminCredentials> | null>(CREDS_FILE, null);
  if (fileRes.error) {
    throw new Error("Admin credentials storage is corrupt.");
  }
  return fileRes.data ? normalizeCreds(fileRes.data) : getDefaultCredentials();
}

export async function ensureSessionVersionInRedis(sessionVersion: number): Promise<boolean> {
  if (!hasRedisConfigured()) return true;
  const expectedVer = Math.max(1, sessionVersion);
  const { readRedisKeyStrict } = await import("@/lib/server/redis");
  const existing = await readRedisKeyStrict<number>(SESSION_VER_REDIS_KEY);
  if (!existing.ok) return false;
  if (existing.found && typeof existing.data === "number" && existing.data === expectedVer) {
    return true;
  }
  return writeRedisKey(SESSION_VER_REDIS_KEY, expectedVer);
}

async function saveAdminCredentials(
  next: StoredAdminCredentials
): Promise<StoredAdminCredentials> {
  const updated: StoredAdminCredentials = {
    ...next,
    updatedAt: new Date().toISOString(),
  };
  const [redisCredOk, redisVerOk, fileOk] = await Promise.all([
    writeRedisKey(REDIS_CREDS_KEY, updated),
    writeRedisKey(SESSION_VER_REDIS_KEY, updated.sessionVersion),
    writeJsonFileAtomic(CREDS_FILE, updated),
  ]);
  if (hasRedisConfigured() && (!redisCredOk || !redisVerOk)) {
    throw new Error("Unable to persist credentials to Redis.");
  }
  if (!hasRedisConfigured() && !fileOk) {
    throw new Error("Unable to persist credentials locally.");
  }
  return updated;
}

export async function getCurrentSessionVersion(): Promise<number> {
  const creds = await readAdminCredentials();
  return creds.sessionVersion || 1;
}

export async function verifyAdminPassword(
  emailInput: string,
  passwordInput: string
): Promise<{ valid: boolean; sessionVersion: number; resolvedEmail: string }> {
  const creds = await readAdminCredentials();
  const normalizedEmail = emailInput.trim().toLowerCase();
  const emailMatches =
    safeTimingEqual(normalizedEmail, creds.email) ||
    safeTimingEqual(normalizedEmail, creds.recoveryEmail);

  const candidateHash =
    creds.passwordHash ||
    process.env.SUPERADMIN_PASSWORD_HASH?.trim() ||
    `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${DUMMY_SCRYPT_SALT}$${"00".repeat(KEYLEN)}`;

  if (!emailMatches || !passwordInput) {
    // Constant-work dummy scrypt execution prevents email-enumeration timing side channel
    await verifySecretScrypt(passwordInput || "dummy-password-check", candidateHash);
    return { valid: false, sessionVersion: creds.sessionVersion, resolvedEmail: creds.email };
  }

  const hashOk = await verifySecretScrypt(passwordInput, candidateHash);
  return {
    valid: Boolean(creds.passwordHash || process.env.SUPERADMIN_PASSWORD_HASH?.trim()) && hashOk,
    sessionVersion: creds.sessionVersion,
    resolvedEmail: creds.email,
  };
}

export async function rotateAdminPassword(params: {
  newPassword: string;
  currentPassword?: string;
  requireCurrentPassword?: boolean;
}): Promise<{ ok: boolean; error?: string; sessionVersion?: number }> {
  const policyErr = validateStrongPassword(params.newPassword);
  if (policyErr) return { ok: false, error: policyErr };

  return runWithFileLock("admin-creds", async () => {
    const creds = await readAdminCredentials();
    if (params.requireCurrentPassword) {
      const lock = await checkAuthLockout("pwd-change", creds.email);
      if (lock.locked) {
        return {
          ok: false,
          error: `Too many failed password attempts. Try again in ${Math.ceil(lock.retryAfterSec / 60)} min.`,
        };
      }
      const check = await verifyAdminPassword(creds.email, params.currentPassword || "");
      if (!check.valid) {
        await recordAuthFailure("pwd-change", creds.email);
        return { ok: false, error: "Current password is incorrect." };
      }
      await clearAuthFailures("pwd-change", creds.email);
    }

    const nextHash = await hashSecretScrypt(params.newPassword);
    const nextVersion = (creds.sessionVersion || 1) + 1;
    await saveAdminCredentials({
      ...creds,
      passwordHash: nextHash,
      sessionVersion: nextVersion,
      pendingOtp: null,
    });

    logStructured("info", "superadmin_password_rotated", {
      email: creds.email,
      sessionVersion: nextVersion,
    });
    return { ok: true, sessionVersion: nextVersion };
  });
}

export async function generateAdminBackupCodes(): Promise<{
  codes: string[];
  remainingCount: number;
}> {
  return runWithFileLock("admin-creds", async () => {
    const creds = await readAdminCredentials();
    const codes: string[] = [];
    const hashes: string[] = [];

    for (let i = 0; i < 6; i++) {
      const raw = crypto.randomBytes(4).toString("hex").toUpperCase();
      const code = `RSH-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
      codes.push(code);
      hashes.push(await hashSecretScrypt(code));
    }

    await saveAdminCredentials({
      ...creds,
      backupCodeHashes: hashes,
    });

    logStructured("info", "superadmin_backup_codes_regenerated", { email: creds.email });
    return { codes, remainingCount: hashes.length };
  });
}

export async function updateAdminRecoveryEmail(
  nextRecoveryEmail: string
): Promise<{ ok: boolean; recoveryEmail?: string; error?: string }> {
  const cleaned = nextRecoveryEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
    return { ok: false, error: "Enter a valid recovery email address." };
  }
  return runWithFileLock("admin-creds", async () => {
    const creds = await readAdminCredentials();
    await saveAdminCredentials({
      ...creds,
      recoveryEmail: cleaned,
    });
    logStructured("info", "superadmin_recovery_email_updated", {
      email: creds.email,
      recoveryEmail: cleaned,
    });
    return { ok: true, recoveryEmail: cleaned };
  });
}

export async function initiateOtpRecovery(emailInput: string): Promise<{
  challengeId: string;
  emailServiceEnabled: boolean;
}> {
  const challengeId = crypto.randomBytes(12).toString("hex");
  const emailServiceEnabled = Boolean(process.env.RESEND_API_KEY?.trim());

  return runWithFileLock("admin-creds", async () => {
    const creds = await readAdminCredentials();
    const normalized = emailInput.trim().toLowerCase();
    const emailMatched =
      safeTimingEqual(normalized, creds.email) ||
      safeTimingEqual(normalized, creds.recoveryEmail);

    const activeUnexpired =
      creds.pendingOtp && creds.pendingOtp.exp > Date.now() && creds.pendingOtp.exp - Date.now() > 14 * 60 * 1000;

    if (!emailMatched || activeUnexpired) {
      await hashSecretScrypt(String(crypto.randomInt(100000, 1000000)));
      return {
        challengeId: emailMatched && activeUnexpired ? creds.pendingOtp!.id : challengeId,
        emailServiceEnabled,
      };
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = await hashSecretScrypt(otp);
    await saveAdminCredentials({
      ...creds,
      pendingOtp: {
        id: challengeId,
        otpHash,
        exp: Date.now() + 15 * 60 * 1000,
        attemptsLeft: 5,
      },
    });

    const destinationEmail = creds.recoveryEmail || creds.email;
    const delivered = emailServiceEnabled
      ? await sendResendEmail({
          to: [destinationEmail],
          subject: "Rashi Real Estate Admin Password Recovery Code",
          circuitName: "resend-recovery-email",
          text: [
            `Your one-time admin verification code is: ${otp}`,
            "",
            "This code expires in 15 minutes and can only be used once.",
            "If you did not request a password reset, rotate SUPERADMIN_SECRET immediately.",
          ].join("\n"),
        })
      : false;

    logStructured("info", "superadmin_otp_recovery_initiated", {
      emailMatched: true,
      delivered,
    });

    return { challengeId, emailServiceEnabled };
  });
}

export async function completeOtpRecovery(params: {
  email: string;
  challengeId: string;
  otp: string;
  newPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  const policyErr = validateStrongPassword(params.newPassword);
  if (policyErr) return { ok: false, error: policyErr };

  return runWithFileLock("admin-creds", async () => {
    const creds = await readAdminCredentials();
    const normalized = params.email.trim().toLowerCase();
    const emailMatched =
      safeTimingEqual(normalized, creds.email) ||
      safeTimingEqual(normalized, creds.recoveryEmail);
    const pending = creds.pendingOtp;

    if (
      !emailMatched ||
      !pending ||
      !safeTimingEqual(params.challengeId.trim(), pending.id) ||
      Date.now() > pending.exp ||
      pending.attemptsLeft <= 0
    ) {
      return {
        ok: false,
        error: "Recovery challenge expired or invalid. Request a new code.",
      };
    }

    // Atomic single-attempt Redis counter & slot enforcement if distributed deployment is active
    if (hasRedisConfigured()) {
      const atomicTries = await incrRedisCounter(`rashi:otp:tries:${pending.id}`, 900);
      if (atomicTries === null || atomicTries > 5) {
        return {
          ok: false,
          error: "Too many OTP verification attempts. Request a new code.",
        };
      }
      const attemptNo = 6 - pending.attemptsLeft;
      const slotOk = await claimRedisOnceKey(`rashi:otp:try:${pending.id}:${attemptNo}`, 900);
      if (slotOk !== true) {
        return {
          ok: false,
          error: "Concurrent OTP attempt rejected. Retry cleanly.",
        };
      }
    }

    const otpValid = await verifySecretScrypt(params.otp.trim(), pending.otpHash);
    if (!otpValid) {
      await saveAdminCredentials({
        ...creds,
        pendingOtp: {
          ...pending,
          attemptsLeft: Math.max(0, pending.attemptsLeft - 1),
        },
      });
      return { ok: false, error: "Invalid recovery code." };
    }

    if (hasRedisConfigured()) {
      const claimed = await claimRedisOnceKey(`rashi:otp:used:${pending.id}`, 900);
      if (claimed !== true) {
        return { ok: false, error: "Recovery challenge already used." };
      }
    }

    const nextHash = await hashSecretScrypt(params.newPassword);
    const nextVersion = (creds.sessionVersion || 1) + 1;
    await saveAdminCredentials({
      ...creds,
      passwordHash: nextHash,
      sessionVersion: nextVersion,
      pendingOtp: null,
    });

    logStructured("info", "superadmin_password_recovered_via_otp", {
      email: creds.email,
      sessionVersion: nextVersion,
    });
    return { ok: true };
  });
}

export async function completeBackupCodeRecovery(params: {
  email: string;
  backupCode: string;
  newPassword: string;
}): Promise<{ ok: boolean; error?: string }> {
  const policyErr = validateStrongPassword(params.newPassword);
  if (policyErr) return { ok: false, error: policyErr };

  return runWithFileLock("admin-creds", async () => {
    const creds = await readAdminCredentials();
    const normalized = params.email.trim().toLowerCase();
    const emailMatched =
      safeTimingEqual(normalized, creds.email) ||
      safeTimingEqual(normalized, creds.recoveryEmail);

    if (!emailMatched) {
      return { ok: false, error: "Invalid admin email or recovery code." };
    }

    const providedCode = params.backupCode.trim().toUpperCase();
    const envRecoveryHash = process.env.SUPERADMIN_RECOVERY_KEY_HASH?.trim();

    let matchedIndex = -1;
    for (let i = 0; i < creds.backupCodeHashes.length; i++) {
      if (await verifySecretScrypt(providedCode, creds.backupCodeHashes[i])) {
        matchedIndex = i;
        break;
      }
    }

    const envKeyMatch =
      Boolean(envRecoveryHash) &&
      (await verifySecretScrypt(params.backupCode.trim(), envRecoveryHash!));

    if (matchedIndex === -1 && !envKeyMatch) {
      return { ok: false, error: "Invalid or already used backup recovery code." };
    }

    if (matchedIndex >= 0 && hasRedisConfigured()) {
      const codeDigest = crypto.createHash("sha256").update(creds.backupCodeHashes[matchedIndex]).digest("hex").slice(0, 16);
      const claimed = await claimRedisOnceKey(`rashi:bkp:used:${codeDigest}`, 86400 * 30);
      if (claimed === false) {
        return { ok: false, error: "Backup recovery code has already been used." };
      }
    }

    const remainingHashes =
      matchedIndex >= 0
        ? creds.backupCodeHashes.filter((_, idx) => idx !== matchedIndex)
        : creds.backupCodeHashes;

    const nextHash = await hashSecretScrypt(params.newPassword);
    const nextVersion = (creds.sessionVersion || 1) + 1;
    await saveAdminCredentials({
      ...creds,
      passwordHash: nextHash,
      backupCodeHashes: remainingHashes,
      sessionVersion: nextVersion,
      pendingOtp: null,
    });

    logStructured("info", "superadmin_password_recovered_via_backup_code", {
      email: creds.email,
      usedEnvKey: envKeyMatch,
      remainingBackupCodes: remainingHashes.length,
      sessionVersion: nextVersion,
    });
    return { ok: true };
  });
}

export async function getAdminSecuritySummary() {
  const creds = await readAdminCredentials();
  return {
    email: creds.email,
    recoveryEmail: creds.recoveryEmail,
    hasCustomPasswordHash: Boolean(
      creds.passwordHash || process.env.SUPERADMIN_PASSWORD_HASH?.trim()
    ),
    remainingBackupCodes: creds.backupCodeHashes.length,
    sessionVersion: creds.sessionVersion,
    emailDeliveryConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
    envRecoveryKeyConfigured: Boolean(process.env.SUPERADMIN_RECOVERY_KEY_HASH?.trim()),
    hashingAlgorithm: `scrypt (N=${SCRYPT_N}, r=${SCRYPT_R}, p=${SCRYPT_P}, 64-byte DK)`,
    updatedAt: creds.updatedAt,
  };
}
