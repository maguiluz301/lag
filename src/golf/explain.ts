import type { Choices, Derived, Handed } from "./types";
import { strikeLabel } from "./model";

export type Explain = {
  lede: string;
  body: string;
  low: string;
  limit: string;
};

function side(simDeg: number, handed: Handed): "left" | "right" | "target" {
  const world = handed === "left" ? -simDeg : simDeg;
  if (Math.abs(world) < 1.2) return "target";
  return world > 0 ? "right" : "left";
}

function pathWords(path: number, handed: Handed): string {
  if (Math.abs(path) < 1.2) return "down the target line";
  const dir = path > 0 ? "in-to-out" : "out-to-in";
  const toward = side(path, handed);
  return `${dir}, ${toward} of the target line`;
}

function faceWords(face: number, handed: Handed): string {
  if (Math.abs(face) < 1.1) return "square to the target";
  const open = face > 0;
  const where = side(face, handed);
  return open
    ? `open, pointing ${where}`
    : `closed, pointing ${where}`;
}

export function explain(c: Choices, d: Derived): Explain {
  const startSide = side(d.startDeg, c.handed);
  const curveSide = side(d.curveDeg, c.handed);
  const start =
    startSide === "target"
      ? "starts on the target line"
      : `starts ${startSide} of the target`;
  const curve =
    curveSide === "target"
      ? "and stays mostly straight"
      : `then bends ${curveSide}`;
  const ftp =
    Math.abs(d.faceToPath) < 1.2
      ? "The face is nearly square to the path, so there is little sidespin."
      : d.faceToPath > 0
        ? "The face is open to the path, so the ball takes on cut spin and bends to the fade side."
        : "The face is closed to the path, so the ball takes on draw spin and bends to the hook side.";

  const causes: string[] = [];
  if (c.faceMode === "set" || c.pathMode === "set") {
    causes.push(
      "Part of this delivery is set by hand, not earned by the body. The ball only knows the club, not the story.",
    );
  }
  if (c.lag < 0.32 && c.hips < 0.45) {
    causes.push(
      "The shoulders have turned more than the hips have cleared, and the wrist angle is spent early. That is the usual route over the top: the club cuts across the ball from outside.",
    );
  } else if (c.hips > 0.65 && c.lag > 0.55) {
    causes.push(
      "Hips clear before the hands arrive, and the wrist angle is still there in delivery. The club shallows and the path comes from the inside.",
    );
  }
  if (c.grip >= 1) {
    causes.push("A stronger grip wants the face closed. Helpful against a slice, a hook if the path is already from the inside.");
  } else if (c.grip <= -1) {
    causes.push("A weaker grip wants the face open. It can hold a fade, and it will not save a path that is already left.");
  }
  if (d.earlyExt > 0.35) {
    causes.push(
      "The spine is standing up through impact — early extension. The low point rises, the strike climbs the face, and speed leaks.",
    );
  }
  if (c.lie === "above") {
    causes.push(
      "With the ball above your feet the plane flattens and the face tends to close. Aim to the fade side and grip down a little.",
    );
  } else if (c.lie === "below") {
    causes.push(
      "With the ball below your feet the plane steepens and the face tends to open. Stay in the posture you started; standing up makes it worse.",
    );
  } else if (c.lie === "uphill") {
    causes.push(
      "Uphill adds loft, sends the ball higher and shorter, and tends to move it to the draw side. Take more club, not a harder swing.",
    );
  } else if (c.lie === "downhill") {
    causes.push(
      "Downhill takes loft off, keeps the ball down, and tends to move it to the fade side. The low point wants to run away from you — ball back, balance back.",
    );
  }
  if (c.wind > 6) {
    causes.push("Into the wind, the same spin climbs and holds. The swing did not get shorter. The air did.");
  } else if (c.wind < -6) {
    causes.push("Downwind, the ball carries farther and lands hotter. Don't chase it with more club speed.");
  }
  if (Math.abs(c.cross) > 6) {
    causes.push("Crosswind moves the whole curve. Aim for the middle, not the hero shot.");
  }

  const attack =
    d.attackDeg > 1.2
      ? `Attack is upward (${d.attackDeg.toFixed(1)}°). The low point is behind the ball, which is what a tee shot wants.`
      : d.attackDeg < -1.2
        ? `Attack is downward (${d.attackDeg.toFixed(1)}°). The club is still descending, which is how an iron compresses the ball — if the face and the strike are with you.`
        : "Attack is nearly level.";

  const low =
    d.lowAheadCm > 1.5
      ? `The bottom of the arc is ${d.lowAheadCm.toFixed(0)} cm ahead of the ball. Irons live here: ball, then turf.`
      : d.lowAheadCm < -1.5
        ? `The bottom of the arc is ${Math.abs(d.lowAheadCm).toFixed(0)} cm behind the ball, so the club is rising as it arrives.`
        : "The ball sits almost on the bottom of the arc.";

  const lede = `${d.shape}. The face is ${faceWords(d.faceDeg, c.handed)} and the path is ${pathWords(d.pathDeg, c.handed)}, so the ball ${start} ${curve}.`;

  const body = [
    ftp,
    attack,
    `Club speed ${d.clubSpeed.toFixed(0)} mph, smash ${d.smash.toFixed(2)}, strike ${strikeLabel(d.strikeV, d.strikeH)}.`,
    causes[0],
  ]
    .filter(Boolean)
    .join(" ");

  const extra = causes.slice(1).join(" ");

  return {
    lede,
    body: extra ? `${body} ${extra}` : body,
    low,
    limit:
      "Teaching model of an athletic amateur — relationships, not a launch monitor. The ball only stores four facts: face, path, speed, and where on the face it was struck.",
  };
}

export function phaseCopy(t: number, lag: number): { name: string; line: string } {
  if (t < 0.08) {
    return {
      name: "Address",
      line: "Most of a repeatable swing is decided before it starts.",
    };
  }
  if (t < 0.22) {
    return {
      name: "Takeaway",
      line: "Club, hands, and chest leave together. The face stays quiet.",
    };
  }
  if (t < 0.4) {
    return {
      name: "Backswing",
      line: "The turn stores the angle. Wrists hinge. The club has not hit anything yet.",
    };
  }
  if (t < 0.52) {
    return {
      name: "Top",
      line:
        lag > 0.55
          ? "Loaded. The wrist angle is still there, waiting on the hips."
          : "The angle is already leaking. Speed will peak too soon.",
    };
  }
  if (t < 0.66) {
    return {
      name: "Transition",
      line:
        lag > 0.45
          ? "From the ground. Hips change direction while the club is still trailing."
          : "The hands start down before the hips have cleared. The path wants to go across.",
    };
  }
  if (t < 0.735) {
    return {
      name: "Delivery",
      line:
        lag > 0.5
          ? "Lag. Hands lead, shaft trails, speed is still building."
          : "The shaft has caught the hands. Loft goes up, speed goes down.",
    };
  }
  if (t < 0.8) {
    return {
      name: "Impact",
      line: "The only moment the ball is invited. Face, path, speed, strike.",
    };
  }
  if (t < 0.92) {
    return {
      name: "Release",
      line: "The club turns over. Nothing here can rewrite the shot. It has left.",
    };
  }
  return {
    name: "Finish",
    line: "Balance is the receipt. If you cannot hold it, something earlier was off.",
  };
}
