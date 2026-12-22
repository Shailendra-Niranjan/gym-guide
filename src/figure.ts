import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { dir, joints, L, type V } from "./body.ts";
import type { Muscle } from "./data.ts";
import type { Mat, Prop, Scene } from "./scenes.ts";

const v = (a: V) => new THREE.Vector3(...a);
const COLORS: Record<Mat, number> = { frame: 0x7f9096, pad: 0x26302d, steel: 0xaab3b0, stack: 0x4c5a55, grip: 0xf5b800 };
const SKIN = 0xc9d0cc, MAIN = 0xe03e2d, HELP = 0xf0a294, WRONG = 0xb9a7a4;

/** Draws the person and the machine for one exercise. */
export class Stage {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);
  controls?: OrbitControls;
  private sun = new THREE.DirectionalLight(0xffffff, 2.2);
  private mats: Record<Mat, THREE.MeshStandardMaterial>;
  private skin = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.75 });
  private dark = new THREE.MeshStandardMaterial({ color: 0x1d2623, roughness: 0.8 });
  private muscleMats = new Map<Muscle, THREE.MeshStandardMaterial>();
  private boxGeo = new THREE.BoxGeometry(1, 1, 1);
  private cylGeo = new THREE.CylinderGeometry(1, 1, 1, 20);
  private props: THREE.Mesh[] = [];
  private body = new THREE.Group();
  private g: Record<string, THREE.Group> = {};
  private ex?: Scene;
  private fit = { center: new THREE.Vector3(), radius: 1 };

  constructor(canvas: HTMLCanvasElement, interactive: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: !interactive });
    this.renderer.shadowMap.enabled = true;
    this.mats = Object.fromEntries(Object.entries(COLORS).map(([k, color]) => [k, new THREE.MeshStandardMaterial({ color, roughness: k === "steel" ? 0.35 : 0.6, metalness: k === "steel" ? 0.5 : 0 })])) as Record<Mat, THREE.MeshStandardMaterial>;
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8d9a95, 2.1));
    const sun = this.sun;
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 5;
    Object.assign(sun.shadow.camera, { left: -2.2, right: 2.2, top: 2.6, bottom: -2.2 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
    this.scene.add(sun);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.ShadowMaterial({ opacity: 0.2 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; this.scene.add(floor, this.body);
    this.buildBody();
    if (interactive) {
      this.controls = new OrbitControls(this.camera, canvas);
      Object.assign(this.controls, { enablePan: false, enableDamping: true, maxPolarAngle: Math.PI / 2 - 0.02 });
      canvas.style.touchAction = "pan-y";
    }
  }

  private mm(m: Muscle) {
    let x = this.muscleMats.get(m);
    if (!x) this.muscleMats.set(m, (x = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.75 })));
    return x;
  }

  private buildBody() {
    const ball = new THREE.SphereGeometry(1, 28, 20);
    const group = (n: string) => { const g = new THREE.Group(); this.body.add(g); return (this.g[n] = g); };
    const egg = (g: THREE.Group, p: V, r: V, m: THREE.Material) => { const o = new THREE.Mesh(ball, m); o.position.set(...p); o.scale.set(...r); o.castShadow = true; g.add(o); return o; };
    const tube = (g: THREE.Group, h: number, r0: number, r1: number, m: THREE.Material) => {
      const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 20), m); o.position.y = h / 2; o.castShadow = true; g.add(o);
      egg(g, [0, 0, 0], [r0, r0, r0], m); egg(g, [0, h, 0], [r1, r1, r1], m);
    };
    const s = this.skin;
    // In every group: x = front, y = along the bone, z = across
    const low = group("low");
    egg(low, [0, 0.0, 0], [0.105, 0.11, 0.165], this.dark); egg(low, [0, 0.12, 0], [0.09, 0.16, 0.132], s);
    for (const z of [-1, 1]) egg(low, [-0.055, -0.03, 0.075 * z], [0.08, 0.095, 0.083], this.mm("glutes"));
    for (const z of [-1, 1]) for (const y of [0.07, 0.135, 0.2]) egg(low, [0.068, y, 0.037 * z], [0.032, 0.036, 0.04], this.mm("abs"));
    for (const z of [-1, 1]) egg(low, [-0.062, 0.13, 0.042 * z], [0.038, 0.11, 0.04], this.mm("lower back"));
    const top = group("top");
    egg(top, [0, 0.13, 0], [0.105, 0.2, 0.158], s); egg(top, [-0.01, 0.27, 0], [0.075, 0.065, 0.175], s);
    for (const z of [-1, 1]) {
      egg(top, [0.066, 0.2, 0.075 * z], [0.052, 0.068, 0.084], this.mm("chest"));
      egg(top, [-0.055, 0.11, 0.09 * z], [0.058, 0.14, 0.074], this.mm("lats"));
      egg(top, [-0.052, 0.255, 0.065 * z], [0.05, 0.075, 0.085], this.mm("upper back"));
    }
    const head = group("head");
    tube(head, 0.13, 0.05, 0.045, s); egg(head, [0.018, 0.22, 0], [0.095, 0.122, 0.078], s); egg(head, [0.112, 0.205, 0], [0.018, 0.024, 0.014], s);
    egg(head, [-0.03, 0.25, 0], [0.084, 0.106, 0.081], this.dark);
    for (const i of [0, 1]) {
      const u = group("upper" + i); tube(u, L.upper, 0.05, 0.037, s); egg(u, [0, 0.015, 0], [0.068, 0.08, 0.068], this.mm("shoulders"));
      egg(u, [0.022, 0.15, 0], [0.036, 0.09, 0.038], this.mm("biceps")); egg(u, [-0.022, 0.145, 0], [0.036, 0.105, 0.04], this.mm("triceps"));
      const f = group("fore" + i); tube(f, L.fore - 0.03, 0.036, 0.025, s); egg(f, [0, 0.075, 0], [0.042, 0.085, 0.04], this.mm("forearms")); egg(f, [0, L.fore, 0], [0.034, 0.048, 0.042], s);
      const t = group("thigh" + i); tube(t, L.thigh, 0.078, 0.05, s); egg(t, [0, 0.05, 0], [0.083, 0.11, 0.083], this.dark);
      egg(t, [0.03, 0.22, 0], [0.052, 0.165, 0.062], this.mm("quads")); egg(t, [-0.032, 0.21, 0], [0.047, 0.155, 0.057], this.mm("hamstrings"));
      egg(t, [0, 0.14, i ? -0.038 : 0.038], [0.055, 0.15, 0.052], this.mm("inner thighs")); egg(t, [-0.005, 0.0, i ? 0.045 : -0.045], [0.07, 0.125, 0.06], this.mm("outer hips"));
      const k = group("shin" + i); tube(k, L.shin, 0.048, 0.031, s); egg(k, [-0.024, 0.13, 0], [0.043, 0.115, 0.048], this.mm("calves"));
      const o = group("foot" + i); egg(o, [0.055, -0.045, 0], [0.135, 0.036, 0.048], this.dark); egg(o, [-0.01, -0.02, 0], [0.055, 0.05, 0.042], this.dark);
    }
  }

  private bone(n: string, a: THREE.Vector3, b: THREE.Vector3, front: THREE.Vector3) {
    const y = b.clone().sub(a).normalize(), x = front.clone().addScaledVector(y, -front.dot(y)).normalize(), z = x.clone().cross(y), g = this.g[n];
    g.position.copy(a); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }

  show(ex: Scene, main: Muscle[], help: Muscle[], wrong: boolean) {
    this.ex = ex;
    for (const [m, mat] of this.muscleMats) mat.color.setHex(main.includes(m) ? MAIN : help.includes(m) ? HELP : wrong ? WRONG : SKIN);
    this.skin.color.setHex(wrong ? WRONG : SKIN);
    this.props.forEach((p) => this.scene.remove(p));
    this.props = ex.f(0, 0).props.map((p) => { const m = new THREE.Mesh(p.k === "b" ? this.boxGeo : this.cylGeo, this.mats[p.m]); m.castShadow = m.receiveShadow = true; this.scene.add(m); return m; });
    const box = new THREE.Box3();
    for (const t of [0, 0.5, 1]) { this.pose(t, wrong ? 1 : 0); this.props.concat([this.body as any]).forEach((o) => box.expandByObject(o)); }
    box.getCenter(this.fit.center); this.fit.radius = box.getSize(new THREE.Vector3()).length() / 2;
    this.pose(0, wrong ? 1 : 0);
  }

  aim() {
    const yaw = ((this.ex?.yaw ?? 38) * Math.PI) / 180, pitch = ((this.ex?.pitch ?? 11) * Math.PI) / 180;
    const half = (this.camera.fov * Math.PI) / 360, d = (this.fit.radius * 0.83) / Math.sin(Math.min(half, Math.atan(Math.tan(half) * this.camera.aspect)));
    const c = this.fit.center;
    this.camera.position.set(c.x + d * Math.cos(pitch) * Math.cos(yaw), c.y + d * Math.sin(pitch), c.z + d * Math.cos(pitch) * Math.sin(yaw));
    this.camera.lookAt(c);
    this.sun.position.set(4 * Math.cos(yaw + 0.5), 5, 4 * Math.sin(yaw + 0.5)); // light always comes from the viewer's side
    if (this.controls) { this.controls.target.copy(c); this.controls.minDistance = d * 0.45; this.controls.maxDistance = d * 1.3; this.controls.update(); }
  }

  size(w: number, h: number, dpr = Math.min(window.devicePixelRatio, 2)) {
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  pose(t: number, wrong: number) {
    const { pose: p, props } = this.ex!.f(t, wrong);
    props.forEach((q: Prop, i) => {
      const m = this.props[i];
      if (q.k === "b") { m.position.set(...q.c); m.scale.set(...q.s); m.rotation.set(0, 0, (q.r * Math.PI) / 180); }
      else { const a = v(q.a), d = v(q.b).sub(a), l = d.length(); m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(q.r, l, q.r); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }
    });
    const j = joints(p), front = (a: number) => { const d = dir(a - 90); return new THREE.Vector3(d[0], d[1], 0); }, chest = p.chest ?? p.tor, neck = p.neck ?? chest;
    const hip = new THREE.Vector3(p.hip[0], p.hip[1], 0), waist = new THREE.Vector3(j.waist[0], j.waist[1], 0), nk = new THREE.Vector3(j.neck[0], j.neck[1], 0), nd = dir(neck);
    this.bone("low", hip, waist, front(p.tor)); this.bone("top", waist, nk, front(chest)); this.bone("head", nk, nk.clone().add(new THREE.Vector3(nd[0], nd[1], 0)), front(neck));
    for (const i of [0, 1]) {
      const flip = (a: V) => { const o = v(a); if (i) o.z *= -1; return o; };
      const A = j.arms[i], G = j.legs[i], ep = flip(A.pole).negate(), kp = flip(G.pole);
      this.bone("upper" + i, flip(A.a), flip(A.m), ep); this.bone("fore" + i, flip(A.m), flip(A.b), ep);
      this.bone("thigh" + i, flip(G.a), flip(G.m), kp); this.bone("shin" + i, flip(G.m), flip(G.b), kp);
      const toe = (i ? p.toeL ?? p.toe : p.toe) ?? 0, f = this.g["foot" + i], a = flip(G.b);
      f.position.copy(a); f.rotation.set(0, 0, (toe * Math.PI) / 180);
    }
    this.body.updateMatrixWorld(true); this.props.forEach((m) => m.updateMatrixWorld());
  }

  draw() { this.controls?.update(); this.renderer.render(this.scene, this.camera); }
  dispose() { this.controls?.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss(); }
}
