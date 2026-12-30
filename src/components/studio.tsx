import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { Bay } from "@/components/bay";
import type { BayInput, View } from "@/components/bay-scene";
import { CLUBS, CLUB_ORDER } from "@/golf/clubs";
import { explain, phaseCopy } from "@/golf/explain";
import { IMPACT_T } from "@/golf/kinematics";
import { derive, lenText, lenUnit, offlineText, strikeLabel } from "@/golf/model";
import { LESSONS, STUDIES, lessonById } from "@/golf/presets";
import type { Choices, Lie } from "@/golf/types";
import { useStudio, type TabId } from "@/lib/studio-store";

const TABS: { id: TabId; label: string }[] = [
  { id: "why", label: "Why" },
  { id: "setup", label: "Setup" },
  { id: "swing", label: "Swing" },
  { id: "place", label: "Place" },
  { id: "study", label: "Study" },
];

const LIES: { id: Lie; label: string }[] = [
  { id: "flat", label: "Flat" },
  { id: "uphill", label: "Uphill" },
  { id: "downhill", label: "Downhill" },
  { id: "above", label: "Ball above" },
  { id: "below", label: "Ball below" },
];

function fmtDeg(n: number, plus: string, minus: string) {
  if (Math.abs(n) < 0.8) return "square";
  return `${Math.abs(n).toFixed(1)}° ${n > 0 ? plus : minus}`;
}

export function Studio() {
  const choices = useStudio((s) => s.choices);
  const units = useStudio((s) => s.units);
  const lessonId = useStudio((s) => s.lessonId);
  const tab = useStudio((s) => s.tab);
  const saves = useStudio((s) => s.saves);
  const setChoices = useStudio((s) => s.setChoices);
  const load = useStudio((s) => s.load);
  const setUnits = useStudio((s) => s.setUnits);
  const setTab = useStudio((s) => s.setTab);
  const saveSwing = useStudio((s) => s.saveSwing);
  const removeSave = useStudio((s) => s.removeSave);

  const [phase, setPhase] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [view, setView] = useState<View>("dtl");
  const [flightT, setFlightT] = useState(-1);
  const [saveName, setSaveName] = useState("");

  const phaseRef = useRef(0);
  const flightRef = useRef(-1);
  const playingRef = useRef(false);
  const choicesRef = useRef(choices);
  const viewRef = useRef(view);
  const toggleRef = useRef<() => void>(() => {});

  phaseRef.current = phase;
  flightRef.current = flightT;
  playingRef.current = playing;
  choicesRef.current = choices;
  viewRef.current = view;

  const shot = useMemo(() => derive(choices), [choices]);
  const lesson = lessonById(lessonId) ?? LESSONS[0];
  const edited = JSON.stringify(choices) !== JSON.stringify(lesson.choices);
  const copy = explain(choices, shot);
  const phaseLine = phaseCopy(phase, choices.lag);
  const lessonIndex = Math.max(0, LESSONS.findIndex((l) => l.id === lesson.id));

  const snap = useRef({ shot, view, choices });
  snap.current = { shot, view, choices };

  function resetFlight() {
    flightRef.current = -1;
    setFlightT(-1);
  }

  function toggle() {
    if (playingRef.current) {
      playingRef.current = false;
      setPlaying(false);
      return;
    }
    if (phaseRef.current >= 0.99) {
      phaseRef.current = 0;
      setPhase(0);
      resetFlight();
    }
    playingRef.current = true;
    setPlaying(true);
  }
  toggleRef.current = toggle;

  useEffect(() => {
    void useStudio.persist.rehydrate();
  }, []);

  function scrub(value: number) {
    playingRef.current = false;
    setPlaying(false);
    phaseRef.current = value;
    setPhase(value);
    if (value < IMPACT_T) resetFlight();
  }

  function goLesson(step: number) {
    const next = LESSONS[(lessonIndex + step + LESSONS.length) % LESSONS.length];
    load(next.choices, next.id);
    phaseRef.current = 0;
    setPhase(0);
    playingRef.current = false;
    setPlaying(false);
    resetFlight();
    setTab("why");
  }

  function applyChoices(partial: Partial<Choices>) {
    setChoices(partial);
    resetFlight();
  }

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (playingRef.current) {
        const dur = 1.28 * (1 / Math.max(0.75, choicesRef.current.tempo));
        let next = phaseRef.current + dt / dur;
        if (phaseRef.current < IMPACT_T && next >= IMPACT_T) flightRef.current = 0;
        if (next >= 1) {
          next = 1;
          playingRef.current = false;
          setPlaying(false);
        }
        phaseRef.current = next;
        setPhase(next);
      }
      const hang = snap.current.shot.hang || 4;
      if (flightRef.current >= 0 && flightRef.current < hang) {
        const t = Math.min(hang, flightRef.current + dt);
        flightRef.current = t;
        setFlightT(t);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (e.code === "Space") {
        e.preventDefault();
        toggleRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const carry = lenText(shot.carryM, units);
  const total = lenText(shot.totalM, units);
  const unit = lenUnit(units);

  const getBay = (): BayInput => ({
    choices: snap.current.choices,
    phase: phaseRef.current,
    view: viewRef.current,
    flightT: flightRef.current,
    flight: snap.current.shot.flight,
    landing: snap.current.shot.landing,
    pathDeg: snap.current.shot.pathDeg,
    faceDeg: snap.current.shot.faceDeg,
    repeat: snap.current.shot.repeat,
  });

  return (
    <div className="studio">
      <header className="topbar">
        <div>
          <div className="mark">LAG</div>
          <p className="text-sm text-muted">Swing mechanics, at impact</p>
        </div>
        <div className="seg" role="group" aria-label="Units">
          <button type="button" aria-pressed={units === "yd"} onClick={() => setUnits("yd")}>
            YD
          </button>
          <button type="button" aria-pressed={units === "m"} onClick={() => setUnits("m")}>
            M
          </button>
        </div>
      </header>

      <div className="stage">
        <div className="bay-frame">
          <Bay get={getBay} />
          <div className="hud">
            <div className="text-sm text-muted">Carry</div>
            <div className="font-display text-4xl leading-none">
              <span className="tabular-nums">{carry}</span>
              <span className="text-lg text-muted"> {unit}</span>
            </div>
            <div className="mt-1 text-sm">
              {shot.shape}
              <span className="text-muted"> · {offlineText(shot.offlineM, choices.handed, units)}</span>
            </div>
          </div>
          <div className="views">
            {(
              [
                ["dtl", "Line"],
                ["face", "Face"],
                ["shot", "Shot"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className="chip"
                aria-pressed={view === id}
                onClick={() => {
                  viewRef.current = id;
                  setView(id);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="transport">
            <div className="flex items-center gap-3">
              <button type="button" className="play" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
                {playing ? <Pause size={20} /> : <Play size={20} />}
              </button>
              <div className="min-w-0">
                <div className="font-display text-xl leading-none">{phaseLine.name}</div>
                <p className="mt-1 text-sm text-muted">{phaseLine.line}</p>
              </div>
            </div>
            <input
              className="lag-range"
              type="range"
              min={0}
              max={1000}
              value={Math.round(phase * 1000)}
              aria-label="Swing phase"
              suppressHydrationWarning
              onChange={(e) => scrub(Number(e.target.value) / 1000)}
            />
          </div>
        </div>

        <section className="dock">
          <div className="lesson-nav">
            <button type="button" className="icon-btn" aria-label="Previous lesson" onClick={() => goLesson(-1)}>
              <ChevronLeft size={18} />
            </button>
            <div className="min-w-0 flex-1">
              <div className="text-sm text-muted">
                Lesson {lesson.index}
                {edited ? " · edited" : ""}
              </div>
              <div className="truncate font-display text-lg leading-tight">{lesson.title}</div>
            </div>
            <button type="button" className="icon-btn" aria-label="Next lesson" onClick={() => goLesson(1)}>
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="tabs" role="tablist">
            {TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="tab"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="dock-scroll">
            {tab === "why" ? (
              <div className="flex flex-col gap-4">
                <p className="text-sm leading-relaxed text-muted">{lesson.body}</p>
                <p className="text-sm text-sage">{lesson.try}</p>
                <div className="panel flex flex-col gap-3">
                  <p className="font-display text-2xl leading-tight">{shot.shape}</p>
                  <p className="text-sm leading-relaxed">{copy.lede}</p>
                  <p className="text-sm leading-relaxed text-muted">{copy.body}</p>
                  <p className="text-sm leading-relaxed">{copy.low}</p>
                </div>
                <div className="facts">
                  <Fact k="Face" v={fmtDeg(shot.faceDeg, "open", "closed")} />
                  <Fact k="Path" v={fmtDeg(shot.pathDeg, "in-to-out", "out-to-in")} />
                  <Fact k="Attack" v={`${shot.attackDeg.toFixed(1)}°`} s={shot.attackDeg >= 0 ? "up" : "down"} />
                  <Fact k="Launch" v={`${shot.launch.toFixed(1)}°`} />
                  <Fact k="Club speed" v={`${shot.clubSpeed.toFixed(0)} mph`} />
                  <Fact k="Smash" v={shot.smash.toFixed(2)} />
                  <Fact k="Backspin" v={`${Math.round(shot.backspin)} rpm`} />
                  <Fact k="Strike" v={strikeLabel(shot.strikeV, shot.strikeH)} />
                  <Fact k="Carry" v={`${carry} ${unit}`} />
                  <Fact k="Total" v={`${total} ${unit}`} />
                </div>
                <p className="text-sm leading-relaxed text-faint">{copy.limit}</p>
              </div>
            ) : null}

            {tab === "setup" ? (
              <div className="flex flex-col gap-4">
                <div className="chip-row" role="group" aria-label="Hands">
                  {(["right", "left"] as const).map((h) => (
                    <button
                      key={h}
                      type="button"
                      className="chip"
                      aria-pressed={choices.handed === h}
                      onClick={() => applyChoices({ handed: h })}
                    >
                      {h === "right" ? "Right-handed" : "Left-handed"}
                    </button>
                  ))}
                </div>
                <div className="chip-row" role="group" aria-label="Club">
                  {CLUB_ORDER.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className="chip"
                      aria-pressed={choices.club === id}
                      onClick={() => applyChoices({ club: id })}
                    >
                      {CLUBS[id].label}
                    </button>
                  ))}
                </div>
                <Slider
                  label="Grip"
                  min={-2}
                  max={2}
                  step={0.05}
                  value={choices.grip}
                  display={choices.grip > 0.35 ? "Strong" : choices.grip < -0.35 ? "Weak" : "Neutral"}
                  hint="Strong closes the face. Weak opens it. It does not fix the path."
                  onChange={(grip) => applyChoices({ grip })}
                />
                <Slider
                  label="Ball"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={choices.ball}
                  display={choices.ball > 0.2 ? "Forward" : choices.ball < -0.2 ? "Back" : "Neutral for this club"}
                  hint="Forward of the low point is struck on the way up. Back is still descending."
                  onChange={(ball) => applyChoices({ ball })}
                />
                <Slider
                  label="Stance"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={choices.stance}
                  display={choices.stance > 0.25 ? "Wide" : choices.stance < -0.25 ? "Narrow" : "Athletic"}
                  hint="Width is the base. Too wide and the hips cannot clear."
                  onChange={(stance) => applyChoices({ stance })}
                />
                <Slider
                  label="Spine tilt"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={choices.tilt}
                  display={choices.tilt > 0.2 ? "Away from target" : choices.tilt < -0.2 ? "Toward target" : "Level"}
                  hint="Tilt away moves the low point back — what a driver wants."
                  onChange={(tilt) => applyChoices({ tilt })}
                />
              </div>
            ) : null}

            {tab === "swing" ? (
              <div className="flex flex-col gap-2">
                <Slider
                  label="Turn"
                  min={0.4}
                  max={1}
                  step={0.01}
                  value={choices.turn}
                  display={choices.turn > 0.85 ? "Full" : choices.turn < 0.6 ? "Short" : "Three-quarter"}
                  hint="How far the shoulders turn. Size without sequence is just a bigger miss."
                  onChange={(turn) => applyChoices({ turn })}
                />
                <Slider
                  label="Hips"
                  min={0}
                  max={1}
                  step={0.01}
                  value={choices.hips}
                  display={choices.hips > 0.7 ? "Clearing" : choices.hips < 0.4 ? "Quiet" : "In the chain"}
                  hint="Hips that clear first shallow the club. Quiet hips with a big turn go over the top."
                  onChange={(hips) => applyChoices({ hips })}
                />
                <Slider
                  label="Lag"
                  min={0}
                  max={1}
                  step={0.01}
                  value={choices.lag}
                  display={choices.lag > 0.66 ? "Held" : choices.lag < 0.35 ? "Cast" : "Stored"}
                  hint="Held means the shaft still trails the hands in delivery. Cast means the angle is already gone."
                  onChange={(lag) => applyChoices({ lag })}
                />
                <Slider
                  label="Tempo"
                  min={0.75}
                  max={1.4}
                  step={0.01}
                  value={choices.tempo}
                  display={choices.tempo > 1.15 ? "Rushed" : choices.tempo < 0.9 ? "Unhurried" : "Smooth"}
                  hint="Rushing separates the hands from the hips. The face arrives late."
                  onChange={(tempo) => applyChoices({ tempo })}
                />
                <Slider
                  label="Plane"
                  min={-1}
                  max={1}
                  step={0.01}
                  value={choices.plane}
                  display={choices.plane > 0.3 ? "Flatter" : choices.plane < -0.3 ? "Upright" : "Standard"}
                  hint="Flatter is more around the body. Upright is more up and down. Both can be on plane."
                  onChange={(plane) => applyChoices({ plane })}
                />
                <div className="panel mt-2 flex flex-col gap-2">
                  <p className="text-sm text-muted">
                    Face and path below are what this body is producing. Set them yourself only to see that the ball
                    does not care where they came from.
                  </p>
                  <div className="chip-row">
                    <button
                      type="button"
                      className="chip"
                      aria-pressed={choices.faceMode === "body"}
                      onClick={() => applyChoices({ faceMode: "body" })}
                    >
                      Face from body
                    </button>
                    <button
                      type="button"
                      className="chip"
                      aria-pressed={choices.faceMode === "set"}
                      onClick={() => applyChoices({ faceMode: "set", faceSet: shot.faceDeg })}
                    >
                      Set face
                    </button>
                  </div>
                  {choices.faceMode === "set" ? (
                    <Slider
                      label="Face angle"
                      min={-12}
                      max={12}
                      step={0.1}
                      value={choices.faceSet}
                      display={fmtDeg(choices.faceSet, "open", "closed")}
                      hint="Positive is open for a right-handed player."
                      onChange={(faceSet) => applyChoices({ faceSet })}
                    />
                  ) : null}
                  <div className="chip-row">
                    <button
                      type="button"
                      className="chip"
                      aria-pressed={choices.pathMode === "body"}
                      onClick={() => applyChoices({ pathMode: "body" })}
                    >
                      Path from body
                    </button>
                    <button
                      type="button"
                      className="chip"
                      aria-pressed={choices.pathMode === "set"}
                      onClick={() => applyChoices({ pathMode: "set", pathSet: shot.pathDeg })}
                    >
                      Set path
                    </button>
                  </div>
                  {choices.pathMode === "set" ? (
                    <Slider
                      label="Path"
                      min={-12}
                      max={12}
                      step={0.1}
                      value={choices.pathSet}
                      display={fmtDeg(choices.pathSet, "in-to-out", "out-to-in")}
                      hint="Positive is in-to-out."
                      onChange={(pathSet) => applyChoices({ pathSet })}
                    />
                  ) : null}
                </div>
              </div>
            ) : null}

            {tab === "place" ? (
              <div className="flex flex-col gap-4">
                <div className="chip-row" role="group" aria-label="Lie">
                  {LIES.map((lie) => (
                    <button
                      key={lie.id}
                      type="button"
                      className="chip"
                      aria-pressed={choices.lie === lie.id}
                      onClick={() => applyChoices({ lie: lie.id })}
                    >
                      {lie.label}
                    </button>
                  ))}
                </div>
                <Slider
                  label="Headwind"
                  min={-20}
                  max={20}
                  step={1}
                  value={choices.wind}
                  display={
                    choices.wind > 1
                      ? `${choices.wind} mph into`
                      : choices.wind < -1
                        ? `${-choices.wind} mph down`
                        : "Still"
                  }
                  hint="Into the wind, the same spin climbs. The swing did not get shorter."
                  onChange={(wind) => applyChoices({ wind })}
                />
                <Slider
                  label="Crosswind"
                  min={-20}
                  max={20}
                  step={1}
                  value={choices.cross}
                  display={
                    Math.abs(choices.cross) < 1
                      ? "None"
                      : `${Math.abs(choices.cross)} mph from the ${choices.cross > 0 ? "left" : "right"}`
                  }
                  hint="Positive wind pushes the ball toward a fade."
                  onChange={(cross) => applyChoices({ cross })}
                />
                <Slider
                  label="Turf"
                  min={0}
                  max={1}
                  step={0.05}
                  value={choices.firm}
                  display={choices.firm > 0.66 ? "Firm" : choices.firm < 0.33 ? "Soft" : "Normal"}
                  hint="Firmness changes roll after landing. It does not change the strike."
                  onChange={(firm) => applyChoices({ firm })}
                />
              </div>
            ) : null}

            {tab === "study" ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm leading-relaxed text-muted">
                  Sketches from traits coaches discuss in public film. Not motion capture, not those players’ swings,
                  and not affiliated with them. The chain is a reference, not a law.
                </p>
                {STUDIES.map((study) => (
                  <button
                    key={study.id}
                    type="button"
                    className="panel text-left"
                    onClick={() => {
                      load(study.choices, lessonId);
                      phaseRef.current = 0;
                      setPhase(0);
                      playingRef.current = false;
                      setPlaying(false);
                      resetFlight();
                    }}
                  >
                    <div className="font-display text-xl">{study.title}</div>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{study.note}</p>
                  </button>
                ))}
                <div className="panel flex flex-col gap-3">
                  <div className="font-display text-xl">Keep this swing</div>
                  <p className="text-sm text-muted">Stored on this device only. A starting point you can return to.</p>
                  <input
                    className="field"
                    value={saveName}
                    placeholder="Name it"
                    aria-label="Swing name"
                    onChange={(e) => setSaveName(e.target.value)}
                  />
                  <button
                    type="button"
                    className="wide"
                    onClick={() => {
                      saveSwing(saveName || `${shot.shape} ${CLUBS[choices.club].label}`);
                      setSaveName("");
                    }}
                  >
                    Save
                  </button>
                  {saves.length === 0 ? <p className="text-sm text-faint">Nothing saved yet.</p> : null}
                  {saves.map((save) => (
                    <div key={save.id} className="flex items-center gap-2">
                      <button
                        type="button"
                        className="chip flex-1"
                        onClick={() => {
                          load(save.choices, lessonId);
                          resetFlight();
                        }}
                      >
                        {save.name}
                      </button>
                      <button
                        type="button"
                        className="text-sm text-muted"
                        aria-label={`Remove ${save.name}`}
                        onClick={() => removeSave(save.id)}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}

function Fact({ k, v, s }: { k: string; v: string; s?: string }) {
  return (
    <div>
      <div className="text-xs tracking-wide text-faint uppercase">{k}</div>
      <div className="tabular-nums">{v}</div>
      {s ? <div className="text-sm text-muted">{s}</div> : null}
    </div>
  );
}

function Slider({
  label,
  min,
  max,
  step,
  value,
  display,
  hint,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  display: string;
  hint: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="slider">
      <span className="flex items-baseline justify-between gap-3 text-sm">
        <span>{label}</span>
        <span className="text-muted tabular-nums">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={label}
        suppressHydrationWarning
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="text-sm leading-snug text-faint">{hint}</span>
    </label>
  );
}
