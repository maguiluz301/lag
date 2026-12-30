import type { Choices } from "./types";

export function baseChoices(partial: Partial<Choices> = {}): Choices {
  return {
    handed: "right",
    club: "7i",
    grip: 0,
    ball: 0,
    stance: 0,
    tilt: 0,
    turn: 0.86,
    hips: 0.7,
    lag: 0.68,
    tempo: 1,
    plane: 0,
    lie: "flat",
    wind: 0,
    cross: 0,
    firm: 0.55,
    faceMode: "body",
    faceSet: 0,
    pathMode: "body",
    pathSet: 0,
    ...partial,
  };
}

export type Lesson = {
  id: string;
  index: string;
  title: string;
  body: string;
  try: string;
  choices: Choices;
};

export type Study = {
  id: string;
  title: string;
  note: string;
  choices: Choices;
};

const chain7 = baseChoices();
const chainDriver = baseChoices({
  club: "driver",
  tilt: 0.65,
  ball: 0.15,
  stance: 0.15,
  turn: 0.9,
  hips: 0.74,
});

export const LESSONS: Lesson[] = [
  {
    id: "impact",
    index: "01",
    title: "The ball only knows impact",
    body: "The ball never sees your backswing. It stores four facts: where the face pointed, where the club was traveling, how fast, and where on the face it met the ball. Everything else in this studio matters only because it changes those four.",
    try: "Play it and stop on Impact. The pale line is the target. The club's travel is the path.",
    choices: chain7,
  },
  {
    id: "grip",
    index: "02",
    title: "Grip is where the face lives",
    body: "Neutral means the lead-hand crease points between your trail shoulder and your chin. Stronger — more of the lead hand on top — wants the face closed. Weaker wants it open. A stronger grip does not fix a path that still cuts across the ball. It trades a slice for a pull, or a hook.",
    try: "Move Grip from weak to strong and watch only the face number. Then look at where the ball starts.",
    choices: baseChoices({ grip: -1.2 }),
  },
  {
    id: "address",
    index: "03",
    title: "Ball, stance, low point",
    body: "The club descends, bottoms out, then rises. That bottom is the low point. A ball back of it is struck while the club is still going down. A ball forward of it is struck on the way up. Stance is the base the turn stands on: too narrow and you sway, too wide and the hips cannot clear. Tilt points the sternum, and the low point follows.",
    try: "Stay on the 7-iron and slide Ball from back to forward. Then switch to the driver — the neutral spot is already forward, on a tee.",
    choices: baseChoices({ club: "7i", ball: -0.35 }),
  },
  {
    id: "turn",
    index: "04",
    title: "The turn is a sequence",
    body: "Power starts in the ground. Hips turn, then the torso, and they do not turn the same amount. A big shoulder turn with quiet hips looks violent and usually throws the club over the top, path left of the target. Hips that clear toward the target shallow the club and bring the path from the inside. Match them. Don't collect turns.",
    try: "Drop Hips toward quiet and leave Turn full. That is the over-the-top pattern. Then give the hips back.",
    choices: baseChoices({ turn: 0.95, hips: 0.28, lag: 0.34, tempo: 1.15 }),
  },
  {
    id: "lag",
    index: "05",
    title: "Lag is stored, then spent",
    body: "Lag is the angle between the lead arm and the shaft, kept into the downswing so the club trails the hands. It is not a pose you hold after the ball. Store it going up, keep it while the hips change direction, let it release through impact. Cast it early and the clubhead passes the hands: speed drops, loft rises, irons stop compressing.",
    try: "Move Lag from cast to held and watch shaft lean, launch, and carry on the 7-iron. Stop on Delivery.",
    choices: baseChoices({ lag: 0.12, tempo: 1.2, hips: 0.4 }),
  },
  {
    id: "facepath",
    index: "06",
    title: "Face starts it. Path curves it.",
    body: "Where the face points is mostly where the ball starts. The gap between face and path is what bends it. Square to the path: the ball goes straight along that path — a push or a pull can be 'straight'. Closed to the path: one curve. Open to the path: the other. A slice is usually a path going to the draw side and a face open to that path. Two facts. One tip never fixes both.",
    try: "Open Delivery and set the face and the path yourself. Build a push, a pull, a draw, and a slice on purpose.",
    choices: baseChoices({
      club: "driver",
      tilt: 0.55,
      grip: -1,
      hips: 0.3,
      lag: 0.18,
      tempo: 1.22,
      turn: 0.88,
    }),
  },
  {
    id: "ground",
    index: "07",
    title: "The ground is part of the swing",
    body: "Uphill adds loft and tends to send the ball to the draw side, higher and shorter. Downhill does the opposite. Ball above your feet flattens the plane and curves toward you. Ball below your feet steepens it and curves away — and punishes standing up. Wind does not care about your backswing. The swing you trust is the one that still balances on a slope.",
    try: "Take the chain 7-iron onto Ball above, then Ball below. Read the face and the path before you touch the grip.",
    choices: baseChoices({ lie: "above" }),
  },
  {
    id: "fit",
    index: "08",
    title: "Fit the chain to a person",
    body: "There is a mechanical reference: sequence from the ground, a face that matches the path, a low point that fits the club. Then there is a person. A flat plane with lag, a huge turn with a fade, a compact swing that wastes nothing — different answers to the same four facts. Use the studies. Save the one you can stand in on Thursday and on a sidehill.",
    try: "Open Studies. Load two sketches with the same club and read which fact each one bought.",
    choices: chain7,
  },
];

export const STUDIES: Study[] = [
  {
    id: "chain",
    title: "The chain",
    note: "A neutral reference, not a person. Ground-up sequence, lag kept into delivery, face quiet, 7-iron low point ahead of the ball.",
    choices: chain7,
  },
  {
    id: "chain-driver",
    title: "Same chain, driver",
    note: "Same ideas, different job. Ball forward, tilt away from the target, tee, upward attack. The motion is not a faster 7-iron.",
    choices: chainDriver,
  },
  {
    id: "slice",
    title: "First slice",
    note: "The pattern most new golfers arrive with. Across the ball, face open to that path, angle spent early. The ball often starts left and bends right.",
    choices: baseChoices({
      club: "driver",
      tilt: 0.35,
      grip: -1.3,
      stance: 0.35,
      turn: 0.9,
      hips: 0.22,
      lag: 0.14,
      tempo: 1.28,
      plane: -0.15,
    }),
  },
  {
    id: "hogan",
    title: "Plane and lag",
    note: "A sketch of ideas coaches discuss from public film of Ben Hogan: a deep pivot, a flatter plane, lag kept late. Not his swing, not motion capture, not affiliated.",
    choices: baseChoices({
      club: "5i",
      grip: 0.15,
      turn: 0.95,
      hips: 0.74,
      lag: 0.74,
      tempo: 0.94,
      plane: 0.5,
      stance: 0.05,
    }),
  },
  {
    id: "nicklaus",
    title: "The turn",
    note: "A sketch of ideas associated with Jack Nicklaus in public film: a very large turn, a more upright plane, and a high fade. Not his swing.",
    choices: baseChoices({
      club: "driver",
      tilt: 0.7,
      grip: -0.45,
      turn: 1,
      hips: 0.52,
      lag: 0.58,
      tempo: 0.92,
      plane: -0.75,
      stance: 0.2,
      ball: 0.1,
    }),
  },
  {
    id: "late",
    title: "Late speed",
    note: "A sketch of traits widely discussed in peak-era Tiger Woods film: hips clear hard, lag holds, then the club releases. Not his swing.",
    choices: baseChoices({
      club: "driver",
      tilt: 0.5,
      grip: 0.15,
      turn: 0.96,
      hips: 0.86,
      lag: 0.72,
      tempo: 1.04,
      plane: 0.1,
      stance: 0.1,
      ball: 0.05,
    }),
  },
  {
    id: "quiet",
    title: "Quiet power",
    note: "A compact modern sketch in the spirit of broadcast swings such as Nelly Korda's: less motion, sequence kept, nothing wasted. Not her swing.",
    choices: baseChoices({
      club: "driver",
      tilt: 0.5,
      grip: 0,
      turn: 0.72,
      hips: 0.7,
      lag: 0.7,
      tempo: 0.9,
      plane: 0.05,
      stance: 0,
      ball: 0.08,
    }),
  },
];

export function lessonById(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}
