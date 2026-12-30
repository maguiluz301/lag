import { derive } from "./model";
import { LESSONS, STUDIES } from "./presets";

function line(name: string) {
  const choices = STUDIES.find((s) => s.id === name)?.choices ?? LESSONS[0].choices;
  const d = derive(choices);
  const carry = Math.round(d.carryM * 1.0936);
  const total = Math.round(d.totalM * 1.0936);
  const off = Math.round(d.offlineM * 1.0936);
  console.log(
    [
      name.padEnd(14),
      d.shape.padEnd(12),
      `carry ${String(carry).padStart(3)}`,
      `tot ${String(total).padStart(3)}`,
      `off ${String(off).padStart(4)}`,
      `face ${d.faceDeg.toFixed(1).padStart(5)}`,
      `path ${d.pathDeg.toFixed(1).padStart(5)}`,
      `atk ${d.attackDeg.toFixed(1).padStart(5)}`,
      `lean ${d.shaftLean.toFixed(1).padStart(5)}`,
      `loft ${d.dynamicLoft.toFixed(1).padStart(5)}`,
      `launch ${d.launch.toFixed(1).padStart(4)}`,
      `spin ${Math.round(d.backspin).toString().padStart(5)}`,
      `side ${Math.round(d.sidespin).toString().padStart(5)}`,
      `spd ${d.clubSpeed.toFixed(0).padStart(3)}`,
      `smash ${d.smash.toFixed(2)}`,
      `low ${d.lowAheadCm.toFixed(0).padStart(4)}cm`,
      `apex ${Math.round(d.apexM * 1.0936)}`,
    ].join("  "),
  );
}

for (const s of STUDIES) line(s.id);
const cast = derive(LESSONS.find((l) => l.id === "lag")!.choices);
console.log(
  "cast7",
  cast.shape,
  Math.round(cast.carryM * 1.0936),
  "launch",
  cast.launch.toFixed(1),
  "atk",
  cast.attackDeg.toFixed(1),
  "lean",
  cast.shaftLean.toFixed(1),
);
