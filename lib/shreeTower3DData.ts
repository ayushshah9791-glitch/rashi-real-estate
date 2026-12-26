export type BlockId = "Block A" | "Block B";

export type ExteriorLevelId =
  | "rooftop"
  | 6
  | 5
  | 4
  | 3
  | 2
  | 1;

export type RoomKind =
  | "living"
  | "dining"
  | "kitchen"
  | "bedroom"
  | "bath"
  | "puja"
  | "balcony";

export interface RoomSpec3D {
  id: string;
  name: string;
  shortLabel: string;
  dimensionsM: string;
  /** Local center relative to unit local origin (metres) */
  x: number;
  z: number;
  width: number;
  depth: number;
  color: string;
  kind: RoomKind;
  /** Which direction the first-person camera looks on arrival (radians around Y) */
  entryYawRad: number;
  /** Real brochure photo reference for comparison if available */
  referencePhotoSrc?: string;
}

export interface UnitSpec3D {
  id: string;
  shortCode: string;
  block: BlockId;
  bhk: "2 BHK" | "3 BHK";
  sbuaSqFt: number;
  facing: string;
  balconiesCount: number;
  tag: string;
  description: string;
  /** Center position relative to the isolated Block floor origin (in real metres) */
  localX: number;
  localZ: number;
  footprintW: number;
  footprintD: number;
  photoSrc: string;
  plan2DSrc: string;
  plan3DSrc: string;
  rooms: RoomSpec3D[];
}

export interface ExteriorFloorBand {
  levelId: ExteriorLevelId;
  title: string;
  shortNum: string;
  typeLabel: string;
  description: string;
  status: "available" | "reserved" | "limited" | "amenity";
  targetView: "floorplan" | "podium" | "rooftop";
  /** Strict non-overlapping Left Wing (Block A) polygons per camera angle */
  blockAPoly: Record<"wide" | "front" | "aerial", [number, number][]>;
  blockATick: Record<"wide" | "front" | "aerial", [number, number]>;
  /** Strict non-overlapping Right/Rear Wing (Block B) polygons per camera angle */
  blockBPoly: Record<"wide" | "front" | "aerial", [number, number][]>;
  blockBTick: Record<"wide" | "front" | "aerial", [number, number]>;
}

export const FLOOR_HEIGHT_M = 3.15;
export const TOTAL_FLOORS = 6; // Portal-verified: 2 Towers x 6 Residential Floors + Stilt Parking + Rooftop

export const BLOCK_CONFIG: Record<
  BlockId,
  {
    name: BlockId;
    corridorWidthM: number;
    offsetX: number;
    offsetZ: number;
    widthM: number;
    depthM: number;
    totalUnitsInBlock: number;
    plan2DSrc: string;
    plan3DSrc: string;
    subtitle: string;
  }
> = {
  "Block A": {
    name: "Block A",
    corridorWidthM: 2.55,
    offsetX: -16.5,
    offsetZ: 0,
    widthM: 26.5,
    depthM: 18.6,
    totalUnitsInBlock: 56,
    plan2DSrc: "/assets/projects/block-a-floor-plan.webp",
    plan3DSrc: "/assets/floorplans/floorplan-typical-3d.webp",
    subtitle: "56 Units · Units A–H per Floor · 2.55m Corridor · Dual Lifts",
  },
  "Block B": {
    name: "Block B",
    corridorWidthM: 2.4,
    offsetX: 16.5,
    offsetZ: 0,
    widthM: 24.8,
    depthM: 18.6,
    totalUnitsInBlock: 36,
    plan2DSrc: "/assets/projects/block-b-floor-plan.webp",
    plan3DSrc: "/assets/floorplans/block-b-floorplan-3d.webp",
    subtitle: "36 Units · Units I–N per Floor · 2.40m Corridor · Spacious 3 BHK Wing",
  },
};

export const EXTERIOR_FLOOR_BANDS: ExteriorFloorBand[] = [
  {
    levelId: "rooftop",
    title: "Rooftop Garden",
    shortNum: "R",
    typeLabel: "Terrace Turf & Stone Walkways",
    description:
      "Landscaped Floor 6+ roof gardens atop Block A & Block B with terracotta pediments and panoramic Odalbakra hills.",
    status: "amenity",
    targetView: "rooftop",
    blockAPoly: {
      wide: [
        [0.24, 0.0],
        [0.60, 0.0],
        [0.60, 0.06],
        [0.24, 0.06],
      ],
      front: [
        [0.275, 0.08],
        [0.585, 0.14],
        [0.585, 0.22],
        [0.275, 0.16],
      ],
      aerial: [
        [0.39, 0.22],
        [0.635, 0.19],
        [0.635, 0.29],
        [0.39, 0.34],
      ],
    },
    blockATick: { wide: [0.61, 0.03], front: [0.59, 0.18], aerial: [0.64, 0.24] },
    blockBPoly: {
      wide: [
        [0.605, 0.0],
        [0.735, 0.0],
        [0.735, 0.07],
        [0.605, 0.06],
      ],
      front: [
        [0.60, 0.15],
        [0.89, 0.24],
        [0.89, 0.31],
        [0.60, 0.22],
      ],
      aerial: [
        [0.13, 0.16],
        [0.375, 0.12],
        [0.375, 0.21],
        [0.13, 0.27],
      ],
    },
    blockBTick: { wide: [0.745, 0.04], front: [0.895, 0.27], aerial: [0.12, 0.22] },
  },
  {
    levelId: 6,
    title: "Sixth Floor (Top)",
    shortNum: "6",
    typeLabel: "Top-Floor Skyline 2 & 3 BHK",
    description:
      "Highest residential floor under the classical cornices and pediments with uninterrupted light and airflow.",
    status: "limited",
    targetView: "floorplan",
    blockAPoly: {
      wide: [
        [0.23, 0.06],
        [0.60, 0.06],
        [0.60, 0.15],
        [0.23, 0.15],
      ],
      front: [
        [0.275, 0.16],
        [0.585, 0.22],
        [0.585, 0.30],
        [0.275, 0.245],
      ],
      aerial: [
        [0.39, 0.34],
        [0.635, 0.29],
        [0.635, 0.37],
        [0.39, 0.42],
      ],
    },
    blockATick: { wide: [0.61, 0.105], front: [0.59, 0.26], aerial: [0.64, 0.33] },
    blockBPoly: {
      wide: [
        [0.605, 0.06],
        [0.735, 0.07],
        [0.735, 0.16],
        [0.605, 0.15],
      ],
      front: [
        [0.60, 0.22],
        [0.89, 0.31],
        [0.89, 0.38],
        [0.60, 0.30],
      ],
      aerial: [
        [0.13, 0.27],
        [0.375, 0.21],
        [0.375, 0.29],
        [0.13, 0.35],
      ],
    },
    blockBTick: { wide: [0.745, 0.11], front: [0.895, 0.345], aerial: [0.12, 0.31] },
  },
  {
    levelId: 5,
    title: "Fifth Floor",
    shortNum: "5",
    typeLabel: "Upper Vastu 2 & 3 BHK",
    description:
      "Quiet fifth-floor residences enjoying breezy courtyard vistas across both wings.",
    status: "available",
    targetView: "floorplan",
    blockAPoly: {
      wide: [
        [0.23, 0.15],
        [0.60, 0.15],
        [0.60, 0.24],
        [0.23, 0.24],
      ],
      front: [
        [0.275, 0.245],
        [0.585, 0.30],
        [0.585, 0.38],
        [0.275, 0.335],
      ],
      aerial: [
        [0.39, 0.42],
        [0.635, 0.37],
        [0.635, 0.45],
        [0.39, 0.50],
      ],
    },
    blockATick: { wide: [0.61, 0.195], front: [0.59, 0.34], aerial: [0.64, 0.41] },
    blockBPoly: {
      wide: [
        [0.605, 0.15],
        [0.735, 0.16],
        [0.735, 0.25],
        [0.605, 0.24],
      ],
      front: [
        [0.60, 0.30],
        [0.89, 0.38],
        [0.89, 0.45],
        [0.60, 0.38],
      ],
      aerial: [
        [0.13, 0.35],
        [0.375, 0.29],
        [0.375, 0.37],
        [0.13, 0.43],
      ],
    },
    blockBTick: { wide: [0.745, 0.205], front: [0.895, 0.415], aerial: [0.12, 0.39] },
  },
  {
    levelId: 4,
    title: "Fourth Floor",
    shortNum: "4",
    typeLabel: "Cross-Ventilated 2 & 3 BHK",
    description:
      "Balanced mid-upper elevation with spacious bedrooms, dual bathrooms, and corner decks.",
    status: "available",
    targetView: "floorplan",
    blockAPoly: {
      wide: [
        [0.23, 0.24],
        [0.60, 0.24],
        [0.60, 0.34],
        [0.23, 0.34],
      ],
      front: [
        [0.275, 0.335],
        [0.585, 0.38],
        [0.585, 0.465],
        [0.275, 0.425],
      ],
      aerial: [
        [0.39, 0.50],
        [0.635, 0.45],
        [0.635, 0.53],
        [0.39, 0.58],
      ],
    },
    blockATick: { wide: [0.61, 0.29], front: [0.59, 0.42], aerial: [0.64, 0.49] },
    blockBPoly: {
      wide: [
        [0.605, 0.24],
        [0.735, 0.25],
        [0.735, 0.35],
        [0.605, 0.34],
      ],
      front: [
        [0.60, 0.38],
        [0.89, 0.45],
        [0.89, 0.52],
        [0.60, 0.465],
      ],
      aerial: [
        [0.13, 0.43],
        [0.375, 0.37],
        [0.375, 0.45],
        [0.13, 0.51],
      ],
    },
    blockBTick: { wide: [0.745, 0.30], front: [0.895, 0.485], aerial: [0.12, 0.47] },
  },
  {
    levelId: 3,
    title: "Third Floor",
    shortNum: "3",
    typeLabel: "Signature Show Level",
    description:
      "Our signature 3rd-floor residence level overlooking the Podium Court across Block A and Block B.",
    status: "available",
    targetView: "floorplan",
    blockAPoly: {
      wide: [
        [0.23, 0.34],
        [0.60, 0.34],
        [0.60, 0.44],
        [0.23, 0.44],
      ],
      front: [
        [0.275, 0.425],
        [0.585, 0.465],
        [0.585, 0.545],
        [0.275, 0.515],
      ],
      aerial: [
        [0.39, 0.58],
        [0.635, 0.53],
        [0.635, 0.61],
        [0.39, 0.66],
      ],
    },
    blockATick: { wide: [0.61, 0.39], front: [0.59, 0.505], aerial: [0.64, 0.57] },
    blockBPoly: {
      wide: [
        [0.605, 0.34],
        [0.735, 0.35],
        [0.735, 0.45],
        [0.605, 0.44],
      ],
      front: [
        [0.60, 0.465],
        [0.89, 0.52],
        [0.89, 0.59],
        [0.60, 0.545],
      ],
      aerial: [
        [0.13, 0.51],
        [0.375, 0.45],
        [0.375, 0.53],
        [0.13, 0.59],
      ],
    },
    blockBTick: { wide: [0.745, 0.40], front: [0.895, 0.555], aerial: [0.12, 0.55] },
  },
  {
    levelId: 2,
    title: "Second Floor",
    shortNum: "2",
    typeLabel: "2 & 3 BHK Palms Level",
    description:
      "Framed cleanly behind swaying palm foliage with direct proximity to Level-1 recreation.",
    status: "available",
    targetView: "floorplan",
    blockAPoly: {
      wide: [
        [0.23, 0.44],
        [0.60, 0.44],
        [0.60, 0.54],
        [0.23, 0.54],
      ],
      front: [
        [0.275, 0.515],
        [0.585, 0.545],
        [0.585, 0.63],
        [0.275, 0.605],
      ],
      aerial: [
        [0.39, 0.66],
        [0.635, 0.61],
        [0.635, 0.69],
        [0.39, 0.74],
      ],
    },
    blockATick: { wide: [0.61, 0.49], front: [0.59, 0.585], aerial: [0.64, 0.65] },
    blockBPoly: {
      wide: [
        [0.605, 0.44],
        [0.735, 0.45],
        [0.735, 0.55],
        [0.605, 0.54],
      ],
      front: [
        [0.60, 0.545],
        [0.89, 0.59],
        [0.89, 0.66],
        [0.60, 0.63],
      ],
      aerial: [
        [0.13, 0.59],
        [0.375, 0.53],
        [0.375, 0.61],
        [0.13, 0.67],
      ],
    },
    blockBTick: { wide: [0.745, 0.50], front: [0.895, 0.625], aerial: [0.12, 0.63] },
  },
  {
    levelId: 1,
    title: "First Floor & Podium",
    shortNum: "1",
    typeLabel: "Podium Courtyard Residences",
    description:
      "Direct garden-deck level overlooking the Badminton Court, Water Fountain & Gazebo between Block A and Block B.",
    status: "reserved",
    targetView: "floorplan",
    blockAPoly: {
      wide: [
        [0.23, 0.54],
        [0.60, 0.54],
        [0.60, 0.66],
        [0.23, 0.66],
      ],
      front: [
        [0.275, 0.605],
        [0.585, 0.63],
        [0.585, 0.72],
        [0.275, 0.70],
      ],
      aerial: [
        [0.39, 0.74],
        [0.635, 0.69],
        [0.635, 0.78],
        [0.39, 0.82],
      ],
    },
    blockATick: { wide: [0.61, 0.60], front: [0.59, 0.675], aerial: [0.64, 0.735] },
    blockBPoly: {
      wide: [
        [0.605, 0.54],
        [0.735, 0.55],
        [0.735, 0.66],
        [0.605, 0.66],
      ],
      front: [
        [0.60, 0.63],
        [0.89, 0.66],
        [0.89, 0.74],
        [0.60, 0.72],
      ],
      aerial: [
        [0.13, 0.67],
        [0.375, 0.61],
        [0.375, 0.69],
        [0.13, 0.75],
      ],
    },
    blockBTick: { wide: [0.745, 0.605], front: [0.895, 0.70], aerial: [0.12, 0.71] },
  },
];

// Helper to synthesize exact mirrored 2BHK (1031-1045 sq.ft) rooms from Block A CAD plan
function buildBlockA2BHKRooms(
  flipX: boolean,
  flipZ: boolean,
  refLiving: string,
  refBed: string
): RoomSpec3D[] {
  const sx = flipX ? -1 : 1;
  const sz = flipZ ? -1 : 1;
  return [
    {
      id: "living",
      name: "Living Hall",
      shortLabel: "Hall",
      dimensionsM: "3.30 × 5.10 m",
      x: -1.55 * sx,
      z: 0.75 * sz,
      width: 3.3,
      depth: 4.8,
      color: "#F59E0B",
      kind: "living",
      entryYawRad: sx > 0 ? 0.4 : -0.4,
      referencePhotoSrc: refLiving,
    },
    {
      id: "dining",
      name: "Dining Area",
      shortLabel: "Dining",
      dimensionsM: "2.25 × 2.70 m",
      x: -0.25 * sx,
      z: -1.85 * sz,
      width: 2.25,
      depth: 2.5,
      color: "#FBBF24",
      kind: "dining",
      entryYawRad: 0.2,
      referencePhotoSrc: "/assets/projects/shree-tower-3.webp",
    },
    {
      id: "puja",
      name: "Puja Alcove",
      shortLabel: "Puja",
      dimensionsM: "1.15 × 1.15 m",
      x: 0.25 * sx,
      z: 2.1 * sz,
      width: 1.15,
      depth: 1.15,
      color: "#FB923C",
      kind: "puja",
      entryYawRad: 0,
    },
    {
      id: "kitchen",
      name: "Modular Kitchen",
      shortLabel: "Kitchen",
      dimensionsM: "2.10 × 2.25 m",
      x: -2.05 * sx,
      z: -2.1 * sz,
      width: 2.1,
      depth: 2.25,
      color: "#10B981",
      kind: "kitchen",
      entryYawRad: -0.8,
      referencePhotoSrc: "/assets/projects/shree-tower-4.webp",
    },
    {
      id: "master",
      name: "Master Bedroom",
      shortLabel: "Master",
      dimensionsM: "3.30 × 3.60 m",
      x: 2.05 * sx,
      z: -2.0 * sz,
      width: 2.75,
      depth: 2.7,
      color: "#8C2D28",
      kind: "bedroom",
      entryYawRad: -0.5,
      referencePhotoSrc: refBed,
    },
    {
      id: "bed2",
      name: "Bedroom 2",
      shortLabel: "Bed 2",
      dimensionsM: "3.00 × 3.60 m",
      x: 1.9 * sx,
      z: 2.05 * sz,
      width: 2.9,
      depth: 2.7,
      color: "#A16207",
      kind: "bedroom",
      entryYawRad: 0.5,
      referencePhotoSrc: "/assets/projects/shree-tower-6.webp",
    },
    {
      id: "bath-attached",
      name: "Attached Bathroom",
      shortLabel: "Bath 1",
      dimensionsM: "2.40 × 1.20 m",
      x: 1.75 * sx,
      z: 0.05 * sz,
      width: 2.4,
      depth: 1.2,
      color: "#38BDF8",
      kind: "bath",
      entryYawRad: 0,
    },
    {
      id: "bath-common",
      name: "Common Toilet",
      shortLabel: "Toilet",
      dimensionsM: "2.10 × 1.20 m",
      x: -0.15 * sx,
      z: -2.35 * sz,
      width: 1.25,
      depth: 2.0,
      color: "#60A5FA",
      kind: "bath",
      entryYawRad: 1.5,
    },
    {
      id: "balcony",
      name: "Scenic Balcony",
      shortLabel: "Balcony",
      dimensionsM: "3.75 × 1.35 m",
      x: -1.3 * sx,
      z: -3.55 * sz,
      width: 3.4,
      depth: 1.25,
      color: "#34D399",
      kind: "balcony",
      entryYawRad: sz > 0 ? Math.PI : 0,
      referencePhotoSrc: "/assets/projects/terrace-garden.webp",
    },
  ];
}

// Helper for Block A West Wing 3 BHK (Units E & F, 1005 sq.ft.)
function buildBlockA3BHKRooms(flipZ: boolean): RoomSpec3D[] {
  const sz = flipZ ? -1 : 1;
  return [
    {
      id: "living",
      name: "Hall & Dining",
      shortLabel: "Hall",
      dimensionsM: "4.50 × 3.00 m",
      x: 0.55,
      z: 0.95 * sz,
      width: 3.8,
      depth: 3.0,
      color: "#F59E0B",
      kind: "living",
      entryYawRad: 0.3,
      referencePhotoSrc: "/assets/projects/shree-tower-2.webp",
    },
    {
      id: "dining",
      name: "Dining Bay",
      shortLabel: "Dining",
      dimensionsM: "2.40 × 2.50 m",
      x: 1.15,
      z: -0.75 * sz,
      width: 2.2,
      depth: 2.2,
      color: "#FBBF24",
      kind: "dining",
      entryYawRad: -0.3,
      referencePhotoSrc: "/assets/projects/shree-tower-3.webp",
    },
    {
      id: "kitchen",
      name: "Modular Kitchen",
      shortLabel: "Kitchen",
      dimensionsM: "1.80 × 3.00 m",
      x: -1.45,
      z: -0.1 * sz,
      width: 2.1,
      depth: 2.4,
      color: "#10B981",
      kind: "kitchen",
      entryYawRad: -0.9,
      referencePhotoSrc: "/assets/projects/shree-tower-4.webp",
    },
    {
      id: "master",
      name: "Master Bedroom",
      shortLabel: "Master",
      dimensionsM: "3.00 × 3.00 m",
      x: 1.15,
      z: -2.65 * sz,
      width: 2.9,
      depth: 3.0,
      color: "#8C2D28",
      kind: "bedroom",
      entryYawRad: -0.4,
      referencePhotoSrc: "/assets/projects/shree-tower-5.webp",
    },
    {
      id: "bed2",
      name: "Bedroom 2",
      shortLabel: "Bed 2",
      dimensionsM: "3.00 × 3.00 m",
      x: -1.45,
      z: -2.65 * sz,
      width: 2.8,
      depth: 3.0,
      color: "#A16207",
      kind: "bedroom",
      entryYawRad: 0.4,
      referencePhotoSrc: "/assets/projects/shree-tower-6.webp",
    },
    {
      id: "bed3",
      name: "Bedroom 3",
      shortLabel: "Bed 3",
      dimensionsM: "2.70 × 3.30 m",
      x: -1.45,
      z: 2.65 * sz,
      width: 2.6,
      depth: 2.1,
      color: "#B45309",
      kind: "bedroom",
      entryYawRad: 0.7,
    },
    {
      id: "bath-attached",
      name: "Attached Toilet",
      shortLabel: "Bath 1",
      dimensionsM: "1.85 × 1.35 m",
      x: 1.15,
      z: 2.6 * sz,
      width: 1.85,
      depth: 1.35,
      color: "#38BDF8",
      kind: "bath",
      entryYawRad: 0,
    },
    {
      id: "bath-common",
      name: "Common Toilet",
      shortLabel: "Toilet",
      dimensionsM: "2.10 × 1.20 m",
      x: -1.45,
      z: 0.95 * sz,
      width: 2.1,
      depth: 1.15,
      color: "#60A5FA",
      kind: "bath",
      entryYawRad: 0,
    },
    {
      id: "balcony",
      name: "West View Balcony",
      shortLabel: "Balcony",
      dimensionsM: "2.85 × 1.50 m",
      x: -3.15,
      z: 2.1 * sz,
      width: 1.35,
      depth: 2.75,
      color: "#34D399",
      kind: "balcony",
      entryYawRad: Math.PI / 2,
      referencePhotoSrc: "/assets/extracted/shree-tower-view.webp",
    },
  ];
}

// Helper for Block B Corner Grand 3 BHK (Units I, J, L, M: 1407-1414 sq.ft.) matching block-b-third-floor-plan.png
function buildBlockBCornerRooms(flipX: boolean, flipZ: boolean): RoomSpec3D[] {
  const sx = flipX ? -1 : 1;
  const sz = flipZ ? -1 : 1;
  return [
    {
      id: "living",
      name: "Grand Living Hall",
      shortLabel: "Hall",
      dimensionsM: "3.30 × 4.20 m",
      x: -1.85 * sx,
      z: -1.35 * sz,
      width: 3.3,
      depth: 3.9,
      color: "#F59E0B",
      kind: "living",
      entryYawRad: 0.25,
      referencePhotoSrc: "/assets/projects/shree-tower-2.webp",
    },
    {
      id: "dining",
      name: "Grand Dining",
      shortLabel: "Dining",
      dimensionsM: "3.30 × 2.70 m",
      x: -1.85 * sx,
      z: 1.85 * sz,
      width: 3.3,
      depth: 2.7,
      color: "#FBBF24",
      kind: "dining",
      entryYawRad: -0.25,
      referencePhotoSrc: "/assets/projects/shree-tower-3.webp",
    },
    {
      id: "kitchen",
      name: "Modular Kitchen",
      shortLabel: "Kitchen",
      dimensionsM: "2.10 × 3.15 m",
      x: -0.15 * sx,
      z: 1.95 * sz,
      width: 2.1,
      depth: 3.0,
      color: "#10B981",
      kind: "kitchen",
      entryYawRad: -0.6,
      referencePhotoSrc: "/assets/projects/shree-tower-4.webp",
    },
    {
      id: "master",
      name: "Master Suite",
      shortLabel: "Master",
      dimensionsM: "3.45 × 3.90 m",
      x: 2.75 * sx,
      z: 1.75 * sz,
      width: 2.4,
      depth: 3.5,
      color: "#8C2D28",
      kind: "bedroom",
      entryYawRad: -0.5,
      referencePhotoSrc: "/assets/projects/shree-tower-5.webp",
    },
    {
      id: "bed2",
      name: "Bedroom 2",
      shortLabel: "Bed 2",
      dimensionsM: "3.30 × 3.90 m",
      x: 2.75 * sx,
      z: -1.75 * sz,
      width: 2.4,
      depth: 3.5,
      color: "#A16207",
      kind: "bedroom",
      entryYawRad: 0.5,
      referencePhotoSrc: "/assets/projects/shree-tower-6.webp",
    },
    {
      id: "bed3",
      name: "Bedroom 3",
      shortLabel: "Bed 3",
      dimensionsM: "3.30 × 3.15 m",
      x: -1.1 * sx,
      z: -1.75 * sz,
      width: 2.1,
      depth: 3.0,
      color: "#B45309",
      kind: "bedroom",
      entryYawRad: 0,
    },
    {
      id: "bath-attached",
      name: "Attached Toilet 1",
      shortLabel: "Bath 1",
      dimensionsM: "2.10 × 1.50 m",
      x: 0.8 * sx,
      z: -1.75 * sz,
      width: 1.35,
      depth: 2.0,
      color: "#38BDF8",
      kind: "bath",
      entryYawRad: 0,
    },
    {
      id: "bath-common",
      name: "Attached Toilet 2",
      shortLabel: "Bath 2",
      dimensionsM: "2.10 × 1.50 m",
      x: 0.8 * sx,
      z: 1.75 * sz,
      width: 1.35,
      depth: 2.0,
      color: "#60A5FA",
      kind: "bath",
      entryYawRad: 0,
    },
    {
      id: "balcony",
      name: "East/West Sky Deck",
      shortLabel: "Balcony",
      dimensionsM: "2.70 × 1.50 m",
      x: 4.15 * sx,
      z: 0,
      width: 1.35,
      depth: 2.7,
      color: "#34D399",
      kind: "balcony",
      entryYawRad: sx > 0 ? -Math.PI / 2 : Math.PI / 2,
      referencePhotoSrc: "/assets/projects/aeirial-view.webp",
    },
  ];
}

export const SHREE_TOWER_UNITS: UnitSpec3D[] = [
  // ================= BLOCK A (UNITS A - H, 56 Total Flats) =================
  {
    id: "Unit A",
    shortCode: "A",
    block: "Block A",
    bhk: "2 BHK",
    sbuaSqFt: 1045,
    facing: "East / North-East",
    balconiesCount: 2,
    tag: "Corner Sunrise Wing",
    description:
      "Corner 2 BHK (1,045 Sq. Ft.) with 3.30 × 5.10 m living hall, dining, puja alcove, 2 bedrooms, 2 glazed toilets & dual balconies.",
    localX: 8.2,
    localZ: -5.3,
    footprintW: 7.4,
    footprintD: 7.8,
    photoSrc: "/assets/projects/shree-tower-2.webp",
    plan2DSrc: "/assets/projects/block-a-floor-plan.webp",
    plan3DSrc: "/assets/floorplans/floorplan-typical-3d.webp",
    rooms: buildBlockA2BHKRooms(false, false, "/assets/projects/shree-tower-2.webp", "/assets/projects/shree-tower-5.webp"),
  },
  {
    id: "Unit B",
    shortCode: "B",
    block: "Block A",
    bhk: "2 BHK",
    sbuaSqFt: 1045,
    facing: "East / South-East",
    balconiesCount: 2,
    tag: "Corner Breeze Wing",
    description:
      "Mirrored corner 2 BHK across the 2.55 m corridor with Hall, Dining, Puja, Kitchen, 2 Bedrooms & 2 Baths.",
    localX: 8.2,
    localZ: 5.3,
    footprintW: 7.4,
    footprintD: 7.8,
    photoSrc: "/assets/projects/shree-tower-3.webp",
    plan2DSrc: "/assets/projects/block-a-floor-plan.webp",
    plan3DSrc: "/assets/floorplans/floorplan-typical-3d.webp",
    rooms: buildBlockA2BHKRooms(false, true, "/assets/projects/shree-tower-3.webp", "/assets/projects/shree-tower-6.webp"),
  },
  {
    id: "Unit C",
    shortCode: "C",
    block: "Block A",
    bhk: "2 BHK",
    sbuaSqFt: 1031,
    facing: "South Courtyard",
    balconiesCount: 2,
    tag: "Central Vastu Wing",
    description:
      "Efficient 1,031 Sq. Ft. central apartment featuring Hall, Dining, Puja corner, 2 Baths, Kitchen & dual balconies.",
    localX: 1.9,
    localZ: 5.3,
    footprintW: 6.4,
    footprintD: 7.6,
    photoSrc: "/assets/projects/shree-tower-5.webp",
    plan2DSrc: "/assets/projects/block-a-floor-plan.webp",
    plan3DSrc: "/assets/floorplans/floorplan-typical-3d.webp",
    rooms: buildBlockA2BHKRooms(true, true, "/assets/projects/shree-tower-2.webp", "/assets/projects/shree-tower-5.webp"),
  },
  {
    id: "Unit D",
    shortCode: "D",
    block: "Block A",
    bhk: "2 BHK",
    sbuaSqFt: 1039,
    facing: "South Courtyard",
    balconiesCount: 2,
    tag: "Lift-Core Convenience",
    description:
      "Well-proportioned 1,039 Sq. Ft. apartment with Hall, Dining, Puja, Kitchen, Master Suite, Guest Bedroom & 2 Baths.",
    localX: -4.4,
    localZ: 5.3,
    footprintW: 6.4,
    footprintD: 7.6,
    photoSrc: "/assets/projects/shree-tower-4.webp",
    plan2DSrc: "/assets/projects/block-a-floor-plan.webp",
    plan3DSrc: "/assets/floorplans/floorplan-typical-3d.webp",
    rooms: buildBlockA2BHKRooms(false, true, "/assets/projects/shree-tower-3.webp", "/assets/projects/shree-tower-6.webp"),
  },
  {
    id: "Unit E",
    shortCode: "E",
    block: "Block A",
    bhk: "3 BHK",
    sbuaSqFt: 1005,
    facing: "West / South Triple-Open",
    balconiesCount: 2,
    tag: "Triple-Open 3 BHK",
    description:
      "3-sided open West Wing 3 BHK featuring 3 full Bedrooms, Hall & Dining, Kitchen, 2 Toilets & 2 Balconies.",
    localX: -10.5,
    localZ: 5.0,
    footprintW: 5.9,
    footprintD: 8.6,
    photoSrc: "/assets/projects/shree-tower-3.webp",
    plan2DSrc: "/assets/projects/block-a-floor-plan.webp",
    plan3DSrc: "/assets/floorplans/floorplan-typical-3d.webp",
    rooms: buildBlockA3BHKRooms(false),
  },
  {
    id: "Unit F",
    shortCode: "F",
    block: "Block A",
    bhk: "3 BHK",
    sbuaSqFt: 1005,
    facing: "West / North Triple-Open",
    balconiesCount: 2,
    tag: "North Skyline 3 BHK",
    description:
      "Mirrored West Wing 3 BHK enjoying cool northern ventilation, 3 Bedrooms, 2 Toilets, Kitchen & 2 Balconies.",
    localX: -10.5,
    localZ: -5.0,
    footprintW: 5.9,
    footprintD: 8.6,
    photoSrc: "/assets/projects/shree-tower-6.webp",
    plan2DSrc: "/assets/projects/block-a-floor-plan.webp",
    plan3DSrc: "/assets/floorplans/floorplan-typical-3d.webp",
    rooms: buildBlockA3BHKRooms(true),
  },
  {
    id: "Unit G",
    shortCode: "G",
    block: "Block A",
    bhk: "2 BHK",
    sbuaSqFt: 1039,
    facing: "North Podium Garden",
    balconiesCount: 2,
    tag: "Podium View",
    description:
      "North-facing 1,039 Sq. Ft. 2 BHK overlooking the badminton court & fountain courtyard with all rooms complete.",
    localX: -4.4,
    localZ: -5.3,
    footprintW: 6.4,
    footprintD: 7.6,
    photoSrc: "/assets/projects/terrace-garden.webp",
    plan2DSrc: "/assets/projects/block-a-floor-plan.webp",
    plan3DSrc: "/assets/floorplans/floorplan-typical-3d.webp",
    rooms: buildBlockA2BHKRooms(false, false, "/assets/projects/shree-tower-2.webp", "/assets/projects/shree-tower-5.webp"),
  },
  {
    id: "Unit H",
    shortCode: "H",
    block: "Block A",
    bhk: "2 BHK",
    sbuaSqFt: 1031,
    facing: "North-East Podium",
    balconiesCount: 2,
    tag: "Vastu Harmony",
    description:
      "Vastu-compliant 1,031 Sq. Ft. North-East flat with Hall, Dining, Puja, Kitchen, 2 Bedrooms & 2 Baths.",
    localX: 1.9,
    localZ: -5.3,
    footprintW: 6.4,
    footprintD: 7.6,
    photoSrc: "/assets/projects/shree-tower-8.webp",
    plan2DSrc: "/assets/projects/block-a-floor-plan.webp",
    plan3DSrc: "/assets/floorplans/floorplan-typical-3d.webp",
    rooms: buildBlockA2BHKRooms(true, false, "/assets/projects/shree-tower-3.webp", "/assets/projects/shree-tower-6.webp"),
  },

  // ================= BLOCK B (UNITS I - N, 36 Total Flats across 6 Floors) =================
  {
    id: "Unit I",
    shortCode: "I",
    block: "Block B",
    bhk: "3 BHK",
    sbuaSqFt: 1407,
    facing: "East / North-East Grand Corner",
    balconiesCount: 3,
    tag: "Grand 3 BHK Suite",
    description:
      "Expansive 1,407 Sq. Ft. corner 3 BHK with 3.30 × 6.90 m Grand Hall/Dining, 3 full Bedrooms, 2 Baths, Kitchen & 3 Decks.",
    localX: 7.8,
    localZ: -5.2,
    footprintW: 8.2,
    footprintD: 8.0,
    photoSrc: "/assets/projects/aeirial-view.webp",
    plan2DSrc: "/assets/projects/block-b-floor-plan.webp",
    plan3DSrc: "/assets/extracted/block-b-third-floor-plan.webp",
    rooms: buildBlockBCornerRooms(false, false),
  },
  {
    id: "Unit J",
    shortCode: "J",
    block: "Block B",
    bhk: "3 BHK",
    sbuaSqFt: 1414,
    facing: "East / South-East Corner",
    balconiesCount: 3,
    tag: "Flagship 1,414 Sq. Ft.",
    description:
      "Largest 3 BHK plan (1,414 Sq. Ft.) with crimson feature walls, vitrified floors, 3 Bedrooms, 2 Baths & 3 Balconies.",
    localX: 7.8,
    localZ: 5.2,
    footprintW: 8.2,
    footprintD: 8.0,
    photoSrc: "/assets/projects/shree-tower-9.webp",
    plan2DSrc: "/assets/projects/block-b-floor-plan.webp",
    plan3DSrc: "/assets/extracted/block-b-third-floor-plan.webp",
    rooms: buildBlockBCornerRooms(false, true),
  },
  {
    id: "Unit K",
    shortCode: "K",
    block: "Block B",
    bhk: "3 BHK",
    sbuaSqFt: 1247,
    facing: "South Courtyard",
    balconiesCount: 2,
    tag: "Central 3 BHK",
    description:
      "Practical 1,247 Sq. Ft. central 3 BHK with 4.20 × 3.60 m Drawing Hall, 2.85 × 2.70 m Dining, 3 Bedrooms & 2 Baths.",
    localX: 0.0,
    localZ: 5.2,
    footprintW: 7.0,
    footprintD: 7.8,
    photoSrc: "/assets/projects/terrace-garden.webp",
    plan2DSrc: "/assets/projects/block-b-floor-plan.webp",
    plan3DSrc: "/assets/extracted/block-b-third-floor-plan.webp",
    rooms: [
      { id: "living", name: "Drawing Hall", shortLabel: "Hall", dimensionsM: "4.20 × 3.60 m", x: -0.65, z: -1.45, width: 3.6, depth: 3.6, color: "#F59E0B", kind: "living", entryYawRad: 0.2, referencePhotoSrc: "/assets/projects/shree-tower-2.webp" },
      { id: "dining", name: "Dining Room", shortLabel: "Dining", dimensionsM: "2.85 × 2.70 m", x: -0.15, z: 1.45, width: 2.8, depth: 2.7, color: "#FBBF24", kind: "dining", entryYawRad: -0.2 },
      { id: "kitchen", name: "Modular Kitchen", shortLabel: "Kitchen", dimensionsM: "2.10 × 2.70 m", x: -2.15, z: 1.95, width: 2.1, depth: 2.6, color: "#10B981", kind: "kitchen", entryYawRad: -0.8, referencePhotoSrc: "/assets/projects/shree-tower-4.webp" },
      { id: "master", name: "Master Bedroom", shortLabel: "Master", dimensionsM: "3.30 × 3.30 m", x: 1.95, z: -1.9, width: 3.1, depth: 2.5, color: "#8C2D28", kind: "bedroom", entryYawRad: -0.4, referencePhotoSrc: "/assets/projects/shree-tower-5.webp" },
      { id: "bed2", name: "Bedroom 2", shortLabel: "Bed 2", dimensionsM: "3.30 × 3.30 m", x: 1.95, z: 2.15, width: 3.1, depth: 2.5, color: "#A16207", kind: "bedroom", entryYawRad: 0.4 },
      { id: "bed3", name: "Bedroom 3", shortLabel: "Bed 3", dimensionsM: "4.20 × 2.60 m", x: -2.25, z: -1.8, width: 2.5, depth: 3.0, color: "#B45309", kind: "bedroom", entryYawRad: 0.8 },
      { id: "bath-attached", name: "Attached Toilet", shortLabel: "Bath 1", dimensionsM: "2.55 × 1.35 m", x: -1.85, z: 0.3, width: 2.1, depth: 1.15, color: "#38BDF8", kind: "bath", entryYawRad: 0 },
      { id: "bath-common", name: "Common Toilet", shortLabel: "Toilet", dimensionsM: "2.10 × 1.35 m", x: 1.95, z: 0.12, width: 2.1, depth: 1.25, color: "#60A5FA", kind: "bath", entryYawRad: 0 },
      { id: "balcony", name: "South Balcony", shortLabel: "Balcony", dimensionsM: "2.40 × 1.20 m", x: 0.0, z: 3.45, width: 2.4, depth: 1.2, color: "#34D399", kind: "balcony", entryYawRad: Math.PI },
    ],
  },
  {
    id: "Unit L",
    shortCode: "L",
    block: "Block B",
    bhk: "3 BHK",
    sbuaSqFt: 1411,
    facing: "West / South-West Corner",
    balconiesCount: 3,
    tag: "Sunset 3 BHK Suite",
    description:
      "Sunset-facing 1,411 Sq. Ft. luxury residence featuring massive west veranda deck, 3 Bedrooms, 2 Baths & Grand Hall.",
    localX: -7.8,
    localZ: 5.2,
    footprintW: 8.2,
    footprintD: 8.0,
    photoSrc: "/assets/projects/entrance-gate.webp",
    plan2DSrc: "/assets/projects/block-b-floor-plan.webp",
    plan3DSrc: "/assets/extracted/block-b-third-floor-plan.webp",
    rooms: buildBlockBCornerRooms(true, true),
  },
  {
    id: "Unit M",
    shortCode: "M",
    block: "Block B",
    bhk: "3 BHK",
    sbuaSqFt: 1414,
    facing: "West / North-West Corner",
    balconiesCount: 3,
    tag: "Flagship 1,414 Sq. Ft.",
    description:
      "Flagship 1,414 Sq. Ft. Block B corner 3 BHK with dual orientation, 3 Bedrooms, 2 Glazed Baths & Grand Dining Hall.",
    localX: -7.8,
    localZ: -5.2,
    footprintW: 8.2,
    footprintD: 8.0,
    photoSrc: "/assets/projects/shree-tower.webp",
    plan2DSrc: "/assets/projects/block-b-floor-plan.webp",
    plan3DSrc: "/assets/extracted/block-b-third-floor-plan.webp",
    rooms: buildBlockBCornerRooms(true, false),
  },
  {
    id: "Unit N",
    shortCode: "N",
    block: "Block B",
    bhk: "2 BHK",
    sbuaSqFt: 1071,
    facing: "North Courtyard",
    balconiesCount: 2,
    tag: "Oversized 2 BHK",
    description:
      "Block B's exclusive spacious 2 BHK (1,071 Sq. Ft.) with 3.45 × 4.65 m hall, separate 2.25 × 2.65 m dining & 2 glazed toilets.",
    localX: 0.0,
    localZ: -5.2,
    footprintW: 7.0,
    footprintD: 7.6,
    photoSrc: "/assets/projects/shree-tower-4.webp",
    plan2DSrc: "/assets/projects/block-b-floor-plan.webp",
    plan3DSrc: "/assets/extracted/block-b-third-floor-plan.webp",
    rooms: [
      { id: "living", name: "Living Hall", shortLabel: "Hall", dimensionsM: "3.45 × 4.65 m", x: 1.0, z: 1.25, width: 3.3, depth: 3.9, color: "#F59E0B", kind: "living", entryYawRad: 0.25, referencePhotoSrc: "/assets/projects/shree-tower-2.webp" },
      { id: "dining", name: "Dining Area", shortLabel: "Dining", dimensionsM: "2.25 × 2.65 m", x: -0.25, z: -1.15, width: 2.25, depth: 2.5, color: "#FBBF24", kind: "dining", entryYawRad: -0.2 },
      { id: "kitchen", name: "Modular Kitchen", shortLabel: "Kitchen", dimensionsM: "1.95 × 2.85 m", x: -2.0, z: 2.1, width: 2.0, depth: 2.0, color: "#10B981", kind: "kitchen", entryYawRad: -0.8, referencePhotoSrc: "/assets/projects/shree-tower-4.webp" },
      { id: "master", name: "Master Bedroom", shortLabel: "Master", dimensionsM: "3.30 × 3.60 m", x: -2.0, z: -1.95, width: 3.0, depth: 2.7, color: "#8C2D28", kind: "bedroom", entryYawRad: -0.4, referencePhotoSrc: "/assets/projects/shree-tower-5.webp" },
      { id: "bed2", name: "Bedroom 2", shortLabel: "Bed 2", dimensionsM: "3.30 × 3.60 m", x: 2.05, z: -1.95, width: 3.0, depth: 2.7, color: "#A16207", kind: "bedroom", entryYawRad: 0.4 },
      { id: "bath-attached", name: "Attached Toilet", shortLabel: "Bath 1", dimensionsM: "1.35 × 2.40 m", x: -2.0, z: 0.25, width: 1.35, depth: 1.5, color: "#38BDF8", kind: "bath", entryYawRad: 0 },
      { id: "bath-common", name: "Common Toilet", shortLabel: "Toilet", dimensionsM: "2.40 × 1.35 m", x: 2.05, z: 0.25, width: 2.1, depth: 1.35, color: "#60A5FA", kind: "bath", entryYawRad: 0 },
      { id: "balcony", name: "North Balcony", shortLabel: "Balcony", dimensionsM: "2.40 × 1.20 m", x: -0.2, z: -3.35, width: 2.4, depth: 1.2, color: "#34D399", kind: "balcony", entryYawRad: 0 },
    ],
  },
];

export const unitByIdMap = new Map<string, UnitSpec3D>(
  SHREE_TOWER_UNITS.map((u) => [u.id, u])
);

export const unitsByBlockMap = new Map<BlockId, UnitSpec3D[]>([
  ["Block A", SHREE_TOWER_UNITS.filter((u) => u.block === "Block A")],
  ["Block B", SHREE_TOWER_UNITS.filter((u) => u.block === "Block B")],
]);

export const unitsByBhkMap = new Map<"2 BHK" | "3 BHK", UnitSpec3D[]>([
  ["2 BHK", SHREE_TOWER_UNITS.filter((u) => u.bhk === "2 BHK")],
  ["3 BHK", SHREE_TOWER_UNITS.filter((u) => u.bhk === "3 BHK")],
]);

export const unitsSortedBySbuaDesc: UnitSpec3D[] = [...SHREE_TOWER_UNITS].sort(
  (a, b) => b.sbuaSqFt - a.sbuaSqFt
);

/** O(1) indexed query helper that avoids repeated linear full-table scans */
export function queryIndexedUnits(opts: {
  block?: string;
  bhk?: string;
  q?: string;
  sort?: "sbua-desc" | "sbua-asc" | "default";
}): UnitSpec3D[] {
  let base: UnitSpec3D[];
  if (opts.block === "Block A" || opts.block === "Block B") {
    base = unitsByBlockMap.get(opts.block) ?? [];
    if (opts.bhk === "2 BHK" || opts.bhk === "3 BHK") {
      base = base.filter((u) => u.bhk === opts.bhk);
    }
  } else if (opts.bhk === "2 BHK" || opts.bhk === "3 BHK") {
    base = unitsByBhkMap.get(opts.bhk) ?? [];
  } else {
    base = opts.sort === "sbua-desc" ? unitsSortedBySbuaDesc : SHREE_TOWER_UNITS;
  }

  const qNorm = (opts.q || "").trim().toLowerCase();
  const matched = qNorm
    ? base.filter((u) =>
        `${u.id} ${u.block} ${u.bhk} ${u.facing} ${u.tag} ${u.description}`
          .toLowerCase()
          .includes(qNorm)
      )
    : base;

  if (opts.sort === "sbua-asc") {
    return [...matched].sort((a, b) => a.sbuaSqFt - b.sbuaSqFt);
  }
  if (opts.sort === "sbua-desc" && base !== unitsSortedBySbuaDesc) {
    return [...matched].sort((a, b) => b.sbuaSqFt - a.sbuaSqFt);
  }
  return matched;
}

export function isPointInPolygon(nx: number, ny: number, poly: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = yi > ny !== yj > ny && nx < ((xj - xi) * (ny - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function getFloorConfigurationSummary(block: BlockId) {
  const units = unitsByBlockMap.get(block) ?? [];
  let bhk2Count = 0;
  let bhk3Count = 0;
  for (const u of units) {
    if (u.bhk === "2 BHK") bhk2Count += 1;
    else bhk3Count += 1;
  }
  return { total: units.length, bhk2Count, bhk3Count };
}
