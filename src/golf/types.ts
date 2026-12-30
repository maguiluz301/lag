export type Handed = "right" | "left";

export type ClubId = "driver" | "3w" | "5i" | "7i" | "9i" | "pw" | "sw";

export type Lie = "flat" | "uphill" | "downhill" | "above" | "below";

export type Units = "yd" | "m";

export type Choices = {
  handed: Handed;
  club: ClubId;
  /** -2 weak, 0 neutral, +2 strong. Positive closes the face for a right-handed player. */
  grip: number;
  /** -1 back of the club's neutral spot, +1 forward. */
  ball: number;
  /** -1 narrow, +1 wide. */
  stance: number;
  /** -1 lead shoulder low, +1 trail shoulder low (tilt away from the target). */
  tilt: number;
  /** 0.35 short, 1 full. */
  turn: number;
  /** 0 quiet hips, 1 hips clear hard toward the target. */
  hips: number;
  /** 0 cast, 1 lag held into delivery. */
  lag: number;
  /** 0.75 unhurried, 1 tour-smooth, 1.4 rushed. */
  tempo: number;
  /** -1 upright plane, +1 flat plane, 0 is standard for the club. */
  plane: number;
  lie: Lie;
  /** mph. Positive is into the shot. */
  wind: number;
  /** mph. Positive is left-to-right across a right-handed target line. */
  cross: number;
  /** 0 soft, 1 firm. Changes roll, not the swing. */
  firm: number;
  faceMode: "body" | "set";
  faceSet: number;
  pathMode: "body" | "set";
  pathSet: number;
};

export type FlightPoint = { t: number; x: number; y: number; z: number };

export type Derived = {
  pathDeg: number;
  faceDeg: number;
  attackDeg: number;
  dynamicLoft: number;
  shaftLean: number;
  clubSpeed: number;
  ballSpeed: number;
  smash: number;
  launch: number;
  backspin: number;
  sidespin: number;
  spinLoft: number;
  faceToPath: number;
  startDeg: number;
  carryM: number;
  totalM: number;
  /** Sim-space meters. Positive is the right-handed fade side (right of the target). */
  offlineM: number;
  curveDeg: number;
  apexM: number;
  descent: number;
  hang: number;
  shape: string;
  /** Positive: low point is target-side of the ball. */
  lowAheadCm: number;
  strikeV: number;
  strikeH: number;
  earlyExt: number;
  repeat: number;
  flight: FlightPoint[];
  landing: FlightPoint;
};

export type SavedSwing = {
  id: string;
  name: string;
  choices: Choices;
};
