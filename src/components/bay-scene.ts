import * as THREE from "three";
import { CLUBS } from "@/golf/clubs";
import { lieAngles, poseAt, poseFlat, type Pose } from "@/golf/kinematics";
import type { Choices, FlightPoint } from "@/golf/types";

export type View = "dtl" | "face" | "shot";

export type BayInput = {
  choices: Choices;
  phase: number;
  view: View;
  flightT: number;
  flight: FlightPoint[];
  landing: FlightPoint;
  pathDeg: number;
  faceDeg: number;
  repeat: number;
};

const _y = new THREE.Vector3(0, 1, 0);
const _d = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _m = new THREE.Vector3();

function v3(p: { x: number; y: number; z: number }, out: THREE.Vector3) {
  return out.set(p.x, p.y, p.z);
}

function placeBone(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3) {
  _d.subVectors(b, a);
  const length = Math.max(0.001, _d.length());
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  _d.multiplyScalar(1 / length);
  if (_d.y < -0.999) mesh.quaternion.set(1, 0, 0, 0);
  else mesh.quaternion.setFromUnitVectors(_y, _d);
  mesh.scale.set(1, length, 1);
  mesh.visible = true;
}

function sampleFlight(points: FlightPoint[], t: number) {
  if (points.length === 0) return { x: 0, y: 0, z: 0 };
  if (t <= points[0].t) return points[0];
  for (let i = 1; i < points.length; i++) {
    const b = points[i];
    if (b.t >= t) {
      const a = points[i - 1];
      const u = (t - a.t) / Math.max(0.0001, b.t - a.t);
      return {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
        z: a.z + (b.z - a.z) * u,
      };
    }
  }
  return points[points.length - 1];
}

export function mountBay(host: HTMLElement, get: () => BayInput): () => void {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x101210, 1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x101210);
  scene.fog = new THREE.Fog(0x101210, 28, 210);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.08, 500);
  const world = new THREE.Group();
  const lie = new THREE.Group();
  world.add(lie);
  scene.add(world);

  scene.add(new THREE.HemisphereLight(0xc5cdc4, 0x1a2420, 0.85));
  const sun = new THREE.DirectionalLight(0xf4efe4, 2.1);
  sun.position.set(-4.5, 9, -2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 24;
  sun.shadow.camera.left = -5;
  sun.shadow.camera.right = 5;
  sun.shadow.camera.top = 5;
  sun.shadow.camera.bottom = -5;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0x8aa58c, 0.28);
  fill.position.set(3, 2, 4);
  scene.add(fill);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    new THREE.MeshStandardMaterial({ color: 0x15201b, roughness: 1, metalness: 0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const fairway = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 340),
    new THREE.MeshStandardMaterial({ color: 0x1d2e26, roughness: 1, metalness: 0 }),
  );
  fairway.rotation.x = -Math.PI / 2;
  fairway.position.set(0, 0.01, 150);
  fairway.receiveShadow = true;
  scene.add(fairway);

  const lineMat = new THREE.LineBasicMaterial({ color: 0x314038 });
  const yardGroup = new THREE.Group();
  for (let yards = 50; yards <= 250; yards += 50) {
    const z = yards * 0.9144;
    const g = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-14, 0.03, z),
      new THREE.Vector3(14, 0.03, z),
    ]);
    yardGroup.add(new THREE.Line(g, lineMat));
  }
  scene.add(yardGroup);

  const pad = new THREE.Mesh(
    new THREE.CircleGeometry(2.15, 40),
    new THREE.MeshStandardMaterial({ color: 0x24382e, roughness: 1, metalness: 0 }),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.02;
  pad.receiveShadow = true;
  lie.add(pad);

  const boneGeo = new THREE.CylinderGeometry(0.034, 0.034, 1, 8);
  const thinGeo = new THREE.CylinderGeometry(0.012, 0.011, 1, 6);
  const jointGeo = new THREE.SphereGeometry(0.042, 12, 10);
  const headGeo = new THREE.SphereGeometry(0.105, 18, 14);
  const ballGeo = new THREE.SphereGeometry(0.0214, 16, 12);
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xd9d3c6, roughness: 0.62, metalness: 0 });
  const jointMat = new THREE.MeshStandardMaterial({ color: 0x232824, roughness: 0.5, metalness: 0.05 });
  const shaftMat = new THREE.MeshStandardMaterial({
    color: 0xb7bcc4,
    roughness: 0.28,
    metalness: 0.72,
  });
  const headMat = new THREE.MeshStandardMaterial({ color: 0x1c1f1c, roughness: 0.45, metalness: 0.2 });
  const faceMat = new THREE.MeshStandardMaterial({ color: 0xe7e2d6, roughness: 0.4, metalness: 0.1 });
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.35, metalness: 0 });
  for (const m of [boneMat, jointMat, shaftMat, headMat, faceMat, ballMat]) m.side = THREE.DoubleSide;

  const bones: THREE.Mesh[] = [];
  const makeBone = (thin = false) => {
    const mesh = new THREE.Mesh(thin ? thinGeo : boneGeo, thin ? shaftMat : boneMat);
    mesh.castShadow = true;
    lie.add(mesh);
    bones.push(mesh);
    return mesh;
  };
  const pairs = [
    makeBone(),
    makeBone(),
    makeBone(),
    makeBone(),
    makeBone(),
    makeBone(),
    makeBone(),
    makeBone(),
    makeBone(),
    makeBone(),
  ];
  const shaft = makeBone(true);
  const joints: THREE.Mesh[] = [];
  const makeJoint = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    parent.add(mesh);
    joints.push(mesh);
    return mesh;
  };
  const head = makeJoint(headGeo, boneMat, lie);
  const clubHead = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.12), headMat);
  clubHead.castShadow = true;
  lie.add(clubHead);
  const clubFace = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, 0.01), faceMat);
  lie.add(clubFace);
  const ball = new THREE.Mesh(ballGeo, ballMat);
  ball.castShadow = true;
  scene.add(ball);
  const tee = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.008, 0.04, 6),
    new THREE.MeshStandardMaterial({ color: 0xe7e2d6, roughness: 0.6 }),
  );
  scene.add(tee);
  const low = new THREE.Mesh(
    new THREE.SphereGeometry(0.025, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x8aa58c, roughness: 0.4 }),
  );
  lie.add(low);

  const pathLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0x8aa58c }),
  );
  const faceLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0xf2efe8 }),
  );
  const targetLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: 0x3d4a40 }),
  );
  scene.add(pathLine, faceLine, targetLine);

  const trailGeo = new THREE.BufferGeometry();
  const trail = new THREE.Line(
    trailGeo,
    new THREE.LineBasicMaterial({ color: 0xc5cec0, transparent: true, opacity: 0.85 }),
  );
  scene.add(trail);

  const pin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 2.1, 6),
    new THREE.MeshStandardMaterial({ color: 0xe7e2d6, roughness: 0.5 }),
  );
  const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.62, 0.36),
    new THREE.MeshStandardMaterial({
      color: 0xc46a5a,
      side: THREE.DoubleSide,
      roughness: 0.6,
    }),
  );
  pin.add(flag);
  flag.position.set(0.31, 0.85, 0);
  scene.add(pin);

  const scatter = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.48, 40),
    new THREE.MeshBasicMaterial({ color: 0x8aa58c, transparent: true, opacity: 0.45, side: THREE.DoubleSide }),
  );
  scatter.rotation.x = -Math.PI / 2;
  scene.add(scatter);

  let yaw = 0;
  let pitch = 0.08;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  const onDown = (e: PointerEvent) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    renderer.domElement.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (!dragging) return;
    yaw -= (e.clientX - lastX) * 0.005;
    pitch = Math.max(-0.35, Math.min(0.7, pitch + (e.clientY - lastY) * 0.004));
    lastX = e.clientX;
    lastY = e.clientY;
  };
  const onUp = () => {
    dragging = false;
  };
  renderer.domElement.addEventListener("pointerdown", onDown);
  renderer.domElement.addEventListener("pointermove", onMove);
  renderer.domElement.addEventListener("pointerup", onUp);

  const resize = () => {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  resize();

  let trailKey = "";
  let viewHold: View = "dtl";
  let running = true;

  const drawPose = (pose: Pose) => {
    const g = (p: { x: number; y: number; z: number }) => v3(p, _a).clone();
    const leadFoot = g(pose.leadFoot);
    const trailFoot = g(pose.trailFoot);
    const leadKnee = g(pose.leadKnee);
    const trailKnee = g(pose.trailKnee);
    const pelvis = g(pose.pelvis);
    const sternum = g(pose.sternum);
    const leadS = g(pose.leadShoulder);
    const trailS = g(pose.trailShoulder);
    const leadE = g(pose.leadElbow);
    const trailE = g(pose.trailElbow);
    const hands = g(pose.hands);
    const club = g(pose.clubhead);
    placeBone(pairs[0], pelvis, leadKnee);
    placeBone(pairs[1], leadKnee, leadFoot);
    placeBone(pairs[2], pelvis, trailKnee);
    placeBone(pairs[3], trailKnee, trailFoot);
    placeBone(pairs[4], pelvis, sternum);
    placeBone(pairs[5], sternum, leadS);
    placeBone(pairs[6], leadS, leadE);
    placeBone(pairs[7], leadE, hands);
    placeBone(pairs[8], trailS, trailE);
    placeBone(pairs[9], trailE, hands);
    placeBone(shaft, hands, club);
    head.position.set(pose.head.x, pose.head.y, pose.head.z);
    low.position.set(pose.lowPoint.x, pose.lowPoint.y + 0.02, pose.lowPoint.z);
    _d.subVectors(club, hands);
    const sl = Math.max(0.001, _d.length());
    _d.multiplyScalar(1 / sl);
    if (_d.y < -0.999) clubHead.quaternion.set(1, 0, 0, 0);
    else clubHead.quaternion.setFromUnitVectors(_y, _d);
    clubHead.position.copy(club);
    clubFace.position.copy(club).addScaledVector(_d, 0.01);
    clubFace.quaternion.copy(clubHead.quaternion);
  };

  const tick = () => {
    if (!running) return;
    const input = get();
    const frame = lieAngles(input.choices.lie);
    lie.rotation.set(frame.rx, 0, frame.rz);
    lie.position.y = frame.lift;
    world.scale.x = input.choices.handed === "left" ? -1 : 1;

    const flat = poseFlat(input.choices, input.phase);
    drawPose(flat);
    const worldPose = poseAt(input.choices, input.phase);
    const sign = input.choices.handed === "left" ? -1 : 1;
    const flying = input.flightT >= 0;
    const start = worldPose.ball;
    if (!flying) {
      ball.position.set(start.x, start.y, start.z);
      tee.visible = CLUBS[input.choices.club].tee && input.choices.lie === "flat";
      tee.position.set(start.x, 0.02, start.z);
    } else {
      const p = sampleFlight(input.flight, input.flightT);
      ball.position.set(p.x * sign, Math.max(0.021, p.y), p.z);
      tee.visible = false;
    }

    const groundY = start.y > 0.05 ? 0.04 : 0.03;
    const aim = (line: THREE.Line, deg: number, len: number) => {
      const a = deg * (Math.PI / 180);
      const positions = line.geometry.attributes.position as THREE.BufferAttribute;
      positions.setXYZ(0, start.x, groundY, start.z);
      positions.setXYZ(1, start.x + Math.sin(a) * sign * len, groundY, start.z + Math.cos(a) * len);
      positions.needsUpdate = true;
    };
    aim(pathLine, input.pathDeg, 1.5);
    aim(faceLine, input.faceDeg, 1.15);
    const tp = targetLine.geometry.attributes.position as THREE.BufferAttribute;
    tp.setXYZ(0, start.x, groundY, start.z - 0.4);
    tp.setXYZ(1, start.x, groundY, start.z + 6);
    tp.needsUpdate = true;

    const key = `${input.flight.length}:${input.landing.z.toFixed(2)}:${input.landing.x.toFixed(2)}:${sign}`;
    if (key !== trailKey) {
      trailKey = key;
      const pts = input.flight.map((p) => new THREE.Vector3(p.x * sign, Math.max(0.04, p.y), p.z));
      trail.geometry.dispose();
      trail.geometry = new THREE.BufferGeometry().setFromPoints(pts.length ? pts : [new THREE.Vector3()]);
    }
    const landX = input.landing.x * sign;
    pin.position.set(landX, 1.05, input.landing.z);
    const spread = (1.05 - input.repeat) * 14;
    scatter.position.set(landX, 0.04, input.landing.z);
    scatter.scale.setScalar(Math.max(0.4, spread));

    if (input.view !== viewHold) {
      viewHold = input.view;
      yaw = 0;
      pitch = 0.08;
    }
    const look = _m.set(start.x * 0.4 - 0.15, 1.05, start.z + 0.1);
    let cx = 0;
    let cy = 1.4;
    let cz = -4.2;
    if (input.view === "face") {
      cx = 3.5;
      cy = 1.45;
      cz = start.z + 0.15;
      look.set(-0.2, 1.1, start.z);
    } else if (input.view === "shot") {
      const z = Math.max(30, input.landing.z);
      cx = 6 + landX * 0.15;
      cy = Math.max(6, z * 0.16);
      cz = -Math.max(10, z * 0.22);
      look.set(landX * 0.4, Math.min(12, z * 0.04), z * 0.42);
      scene.fog = new THREE.Fog(0x101210, 40, Math.max(220, z * 1.3));
    } else {
      scene.fog = new THREE.Fog(0x101210, 18, 90);
    }
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    const ox = cx * cos - cz * sin;
    const oz = cx * sin + cz * cos;
    camera.position.set(look.x + ox, cy + pitch * 2.2, look.z + oz);
    camera.lookAt(look);
    renderer.render(scene, camera);
    if (running) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  return () => {
    running = false;
    ro.disconnect();
    renderer.domElement.removeEventListener("pointerdown", onDown);
    renderer.domElement.removeEventListener("pointermove", onMove);
    renderer.domElement.removeEventListener("pointerup", onUp);
    renderer.dispose();
    boneGeo.dispose();
    thinGeo.dispose();
    jointGeo.dispose();
    headGeo.dispose();
    ballGeo.dispose();
    host.removeChild(renderer.domElement);
  };
}
