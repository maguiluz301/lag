import type { ClubId } from "./types";

export type Club = {
  id: ClubId;
  label: string;
  loft: number;
  /** Clubhead speed, athletic amateur, mph. */
  speed: number;
  smash: number;
  /** Backspin rpm ≈ clubSpeed × spin loft × spinK. */
  spinK: number;
  length: number;
  /** How flat the plane is. Driver high, wedge near 0. */
  flat: number;
  /** Radians. Negative means the ball sits target-side of the low point (hit up). */
  neutralPhi: number;
  tee: boolean;
};

export const CLUBS: Record<ClubId, Club> = {
  driver: {
    id: "driver",
    label: "Driver",
    loft: 10.5,
    speed: 94,
    smash: 1.47,
    spinK: 2.55,
    length: 1.14,
    flat: 0.4,
    neutralPhi: -0.055,
    tee: true,
  },
  "3w": {
    id: "3w",
    label: "3-wood",
    loft: 15,
    speed: 90,
    smash: 1.44,
    spinK: 2.65,
    length: 1.07,
    flat: 0.32,
    neutralPhi: -0.03,
    tee: true,
  },
  "5i": {
    id: "5i",
    label: "5-iron",
    loft: 23,
    speed: 80,
    smash: 1.38,
    spinK: 2.85,
    length: 0.98,
    flat: 0.2,
    neutralPhi: 0.04,
    tee: false,
  },
  "7i": {
    id: "7i",
    label: "7-iron",
    loft: 30,
    speed: 76,
    smash: 1.36,
    spinK: 3.15,
    length: 0.94,
    flat: 0.14,
    neutralPhi: 0.075,
    tee: false,
  },
  "9i": {
    id: "9i",
    label: "9-iron",
    loft: 40,
    speed: 71,
    smash: 1.33,
    spinK: 3.35,
    length: 0.91,
    flat: 0.08,
    neutralPhi: 0.1,
    tee: false,
  },
  pw: {
    id: "pw",
    label: "Pitching",
    loft: 46,
    speed: 68,
    smash: 1.28,
    spinK: 3.45,
    length: 0.9,
    flat: 0.05,
    neutralPhi: 0.12,
    tee: false,
  },
  sw: {
    id: "sw",
    label: "Sand",
    loft: 56,
    speed: 62,
    smash: 1.22,
    spinK: 3.55,
    length: 0.89,
    flat: 0.02,
    neutralPhi: 0.145,
    tee: false,
  },
};

export const CLUB_ORDER: ClubId[] = ["driver", "3w", "5i", "7i", "9i", "pw", "sw"];
