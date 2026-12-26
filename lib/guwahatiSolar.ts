export interface GuwahatiSolarState {
  /** Formatted local IST clock string, e.g. "7:00 AM" */
  clockLabel: string;
  /** Solar elevation above horizon in degrees (0°–82°) */
  altitudeDeg: number;
  /** Compass azimuth in degrees clockwise from North (East ≈ 90°, South ≈ 180°, West ≈ 270°) */
  azimuthDeg: number;
  compassLabel: string;
  /** Normalized 3D sun vector matching Shree Tower (+X East, +Y Up, +Z South) */
  sunDir: { x: number; y: number; z: number };
  /** Warmth temperature in Kelvin (2600K dusk .. 5600K noon) */
  kelvin: number;
  /** RGB triplet (0..1) for directional sun light */
  sunColor: { r: number; g: number; b: number };
  /** Direct sun vs ambient intensity scalars */
  sunIntensity: number;
  hemiIntensity: number;
  /** 0..1 evening warm lamp blend factor */
  lampGlowFactor: number;
  /** Unit/room shade-study readout */
  exposurePct: number;
  sunPenetrationM: number;
  overhangShadePct: number;
  shadeSummary: string;
}

const LAT_RAD = (26.1445 * Math.PI) / 180; // Guwahati, Assam (26.1445° N)
const DECL_RAD = (16.2 * Math.PI) / 180; // Clear Assam pre-monsoon spring-summer declination
const SOLAR_NOON_HR = 11.88; // Guwahati 91.74°E inside IST 82.5°E -> local solar noon ~11:53 IST

function unitNormalFromFacing(facing: string): { x: number; z: number } {
  const f = facing.toLowerCase();
  let x = 0;
  let z = 0;
  if (f.includes("east")) x += 1;
  if (f.includes("west")) x -= 1;
  if (f.includes("south")) z += 1;
  if (f.includes("north")) z -= 1;
  if (x === 0 && z === 0) z = 1;
  const len = Math.hypot(x, z) || 1;
  return { x: x / len, z: z / len };
}

function compassFromAzimuth(azDeg: number): string {
  const dirs = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return dirs[Math.round(((azDeg % 360) / 360) * 16) % 16];
}

function kelvinToRgb01(k: number): { r: number; g: number; b: number } {
  const temp = Math.max(2000, Math.min(7000, k)) / 100;
  let r = 255;
  let g = 255;
  let b = 255;
  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    b = temp <= 19 ? 0 : 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }
  return {
    r: Math.max(0, Math.min(1, r / 255)),
    g: Math.max(0, Math.min(1, g / 255)),
    b: Math.max(0, Math.min(1, b / 255)),
  };
}

/**
 * Computes real physical Guwahati (26.14° N) solar position, shadow reach,
 * Kelvin daylight warmth, and balcony overhang shade penetration inside rooms
 * for any slider value `sunRatio` in [0, 1] (0 = 7:00 AM IST -> 1 = 6:00 PM IST).
 */
export function computeGuwahatiSolarState(
  sunRatio: number,
  unitFacing = "East / North-East"
): GuwahatiSolarState {
  const sr = Math.max(0, Math.min(1, sunRatio));
  const hourDec = 7.0 + sr * 11.0; // 7:00 AM -> 6:00 PM IST

  const totalMins = Math.round(hourDec * 60);
  const h24 = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  const h12 = h24 > 12 ? h24 - 12 : h24 === 0 ? 12 : h24;
  const clockLabel = `${h12}:${mins.toString().padStart(2, "0")} ${h24 >= 12 ? "PM" : "AM"}`;

  // True hour angle (15° per hour relative to solar noon)
  const hourAngleRad = ((hourDec - SOLAR_NOON_HR) * 15 * Math.PI) / 180;

  const sinAlt =
    Math.sin(LAT_RAD) * Math.sin(DECL_RAD) +
    Math.cos(LAT_RAD) * Math.cos(DECL_RAD) * Math.cos(hourAngleRad);
  const clampedSinAlt = Math.max(0.05, Math.min(0.995, sinAlt));
  const altRad = Math.asin(clampedSinAlt);
  const altitudeDeg = Math.round((altRad * 180) / Math.PI);

  // Solar azimuth measured clockwise from North (+90° East, 180° South, 270° West)
  const cosAlt = Math.max(0.05, Math.cos(altRad));
  const cosAzSouth =
    (Math.sin(DECL_RAD) - Math.sin(LAT_RAD) * clampedSinAlt) /
    (Math.cos(LAT_RAD) * cosAlt);
  const azFromSouth = Math.acos(Math.max(-1, Math.min(1, cosAzSouth)));
  const azRadFromNorth =
    hourAngleRad < 0 ? Math.PI - azFromSouth : Math.PI + azFromSouth;
  const azimuthDeg = Math.round(((azRadFromNorth * 180) / Math.PI + 360) % 360);

  // World coordinate basis: +X = East (sin(az)), +Y = Up (sin(alt)), +Z = South (-cos(az))
  const sunX = cosAlt * Math.sin(azRadFromNorth);
  const sunY = clampedSinAlt;
  const sunZ = -cosAlt * Math.cos(azRadFromNorth);

  // Daylight Kelvin curve driven by physical solar air-mass elevation
  const altNorm = Math.max(0, Math.min(1, (altitudeDeg - 6) / 68));
  const kelvin = Math.round(2650 + Math.pow(altNorm, 0.72) * 2900);
  const sunColor = kelvinToRgb01(kelvin);

  const duskBlend = Math.max(0, Math.min(1, (sr - 0.74) / 0.24));
  const dawnWarm = Math.max(0, 1 - sr / 0.18);
  const lampGlowFactor = Math.max(0, Math.min(1, (sr - 0.68) / 0.28));

  const sunIntensity = 0.42 + Math.pow(altNorm, 0.62) * 1.48 - duskBlend * 0.25;
  const hemiIntensity = 0.28 + altNorm * 0.56;

  // Room & Balcony Overhang Shade Study
  // Standard room head height 2.35m, outer balcony overhang projection 1.35m
  const facingVec = unitNormalFromFacing(unitFacing);
  const horizLen = Math.hypot(sunX, sunZ) || 1;
  const alignment = (facingVec.x * sunX + facingVec.z * sunZ) / horizLen;
  const directCos = Math.max(0, alignment);

  const tanAlt = Math.max(0.14, Math.tan(altRad));
  const rawBeamReach = 2.35 / tanAlt;
  const overhangDepth = 1.35 / tanAlt; // horizontal shadow cast inward from upper slab
  const sunPenetrationM =
    directCos > 0.1 && altitudeDeg > 6
      ? Number(
          Math.max(0, Math.min(4.6, (rawBeamReach - Math.min(1.4, overhangDepth * 0.48)) * directCos)).toFixed(1)
        )
      : 0;

  const overhangShadePct = Math.round(Math.min(100, Math.max(12, 100 - sunPenetrationM * 22)));
  const exposurePct = Math.round(
    Math.min(100, Math.max(15, directCos * 85 * (1 - duskBlend * 0.7) + altNorm * 15))
  );

  let shadeSummary = "Bright Indirect Sky Daylight";
  if (lampGlowFactor > 0.62 || dawnWarm > 0.85) {
    shadeSummary =
      sr > 0.75
        ? `6 PM Assam Dusk · Lamps ON (${kelvin}K)`
        : `Low Morning Sun (${sunPenetrationM}m Inside)`;
  } else if (sunPenetrationM >= 1.6) {
    shadeSummary = `Direct Sunbeams · ${sunPenetrationM}m Room Reach`;
  } else if (altitudeDeg >= 64) {
    shadeSummary = `Solar Zenith · Balcony Overhang Shaded`;
  } else if (directCos <= 0.12) {
    shadeSummary = `Self-Shaded Wing · Cool Ambient Fill`;
  }

  return {
    clockLabel,
    altitudeDeg,
    azimuthDeg,
    compassLabel: compassFromAzimuth(azimuthDeg),
    sunDir: { x: sunX, y: sunY, z: sunZ },
    kelvin,
    sunColor,
    sunIntensity: Math.max(0.28, sunIntensity),
    hemiIntensity,
    lampGlowFactor,
    exposurePct,
    sunPenetrationM,
    overhangShadePct,
    shadeSummary,
  };
}
