/* 3D-конфігуратор плівки. Збірка: esbuild _build/wrap/wrap.src.js --bundle --minify --format=iife --outfile=detailing/wrap.js (потрібен three).
   Модель: CarConcept, © DGG / Eric Chadwick, CC BY 4.0 — узагальнене авто без марки. */
import { WebGLRenderer, Scene, PerspectiveCamera, Color, Mesh, Group, BoxGeometry, PlaneGeometry, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, ShaderMaterial, PMREMGenerator, ACESFilmicToneMapping, DoubleSide, Vector3, Box3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";

// колір: [код, назва, HEX, металік 0–1, перелив]
const COLORS = [["black", "Чорний", "#050506", 0], ["graphite", "Графіт", "#2b2e33", .75], ["cement", "Сірий цемент", "#7d8286", 0], ["silver", "Срібний", "#a9adb2", .85], ["white", "Білий", "#e9e9e6", 0],
  ["sand", "Пісочний", "#a99a80", 0], ["khaki", "Хакі", "#4a5038", 0], ["forest", "Темно-зелений", "#0c3324", .45], ["navy", "Темно-синій", "#0a1b42", .5], ["blue", "Синій", "#0c46b4", .45],
  ["purple", "Фіолетовий", "#3b1766", .6], ["wine", "Вишневий", "#4a0712", .5], ["red", "Червоний", "#b00804", 0], ["orange", "Помаранчевий", "#d24a05", 0], ["yellow", "Жовтий", "#e0ac05", 0], ["shift", "Хамелеон", "#3a4a63", .85, 1]];
const FIN = { gloss: ["Глянець", .34, 1, .03], satin: ["Сатин", .4, .45, .34], matte: ["Мат", .6, 0, .6] };
const st = { c: "cement", f: "gloss", roof: 0, tint: 1, rim: 0 };
new URLSearchParams(location.hash.slice(1)).forEach((v, k) => { if (k in st) st[k] = typeof st[k] === "number" ? +v : v; });
if (!COLORS.some((x) => x[0] === st.c)) st.c = "cement"; if (!FIN[st.f]) st.f = "gloss";

const $ = (s) => document.querySelector(s), box = $("#w3"), cv = $("#w3-c"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let apply3d = () => {}, dirty = () => {};

/* ---------- Панель вибору ---------- */
$("#w-col").innerHTML = COLORS.map(([id, n, h, , sh]) => `<button type="button" role="radio" data-c="${id}" aria-label="${n}" title="${n}" style="--c:${sh ? "conic-gradient(from 40deg,#2b5a7a,#5a3a86,#2f7a66,#2b5a7a)" : h}"></button>`).join("");
$("#w-fin").innerHTML = Object.entries(FIN).map(([id, f]) => `<button type="button" role="radio" data-f="${id}">${f[0]}</button>`).join("");
function sync() {
  const c = COLORS.find((x) => x[0] === st.c), f = FIN[st.f];
  $("#w-name").textContent = `${c[1]}, ${f[0].toLowerCase()}`;
  document.querySelectorAll("[data-c]").forEach((b) => b.setAttribute("aria-checked", b.dataset.c === st.c));
  document.querySelectorAll("[data-f]").forEach((b) => b.setAttribute("aria-checked", b.dataset.f === st.f));
  for (const k of ["roof", "tint", "rim"]) $(`#w-${k}`).checked = !!st[k];
  $("#w-book").dataset.book = `Кольорова плівка: ${c[1].toLowerCase()}, ${f[0].toLowerCase()}${st.roof ? ", чорний дах" : ""}${st.tint ? ", тонування" : ""}${st.rim ? ", чорні диски" : ""}`;
  history.replaceState(null, "", "#" + new URLSearchParams(st)); apply3d();
}
$(".w-panel").addEventListener("click", (e) => { const b = e.target.closest("[data-c],[data-f]"); if (!b) return; if (b.dataset.c) st.c = b.dataset.c; else st.f = b.dataset.f; sync(); });
for (const k of ["roof", "tint", "rim"]) $(`#w-${k}`).onchange = (e) => { st[k] = +e.target.checked; sync(); };
sync();

/* ---------- Сцена ---------- */
function hexCeiling(R, y, mat, nx, nz) { // світлодіодні шестикутники — їх видно у відблисках на кузові
  const g = new Group(), s3 = Math.sqrt(3), geo = new BoxGeometry(R, .05, .075), seen = new Set();
  for (let i = -nx; i <= nx; i++) for (let j = -nz; j <= nz; j++) { const cx = (i + (j & 1) / 2) * s3 * R, cz = j * 1.5 * R;
    for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3, x = cx + Math.cos(a + Math.PI / 6) * R * s3 / 2, z = cz + Math.sin(a + Math.PI / 6) * R * s3 / 2, key = x.toFixed(1) + "," + z.toFixed(1);
      if (seen.has(key)) continue; seen.add(key); const m = new Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = -(a + Math.PI / 6) + Math.PI / 2; g.add(m); } }
  return g;
}
function studioEnv(r) {
  const s = new Scene(), glow = (k) => new MeshBasicMaterial({ color: new Color(k, k * .985, k * .96), side: DoubleSide });
  const room = new Mesh(new BoxGeometry(22, 5, 22), new MeshBasicMaterial({ color: new Color(.035, .035, .04), side: 1 })); room.position.y = 1.6; s.add(room);
  s.add(hexCeiling(2.1, 3.6, glow(24), 3, 3));
  const strip = (w, h, x, y, z, k) => { const m = new Mesh(new PlaneGeometry(w, h), glow(k)); m.position.set(x, y, z); m.lookAt(0, .6, 0); s.add(m); };
  strip(10, .35, -8, 1.5, 0, 6); strip(10, .35, 8, 1.5, 0, 6); strip(6, .5, 0, 1.8, 9, 4); strip(6, .5, 0, 1.8, -9, 3);
  const p = new PMREMGenerator(r), t = p.fromScene(s, .004, .1, 60, { size: 512 }).texture; p.dispose(); return t;
}
async function start() {
  let r; try { r = new WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: "high-performance" }); } catch (e) { box.classList.add("fail"); return; }
  r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
  const sc = new Scene(), cam = new PerspectiveCamera(30, 1, .1, 60); sc.environment = studioEnv(r); sc.environmentIntensity = .62;
  const ctl = new OrbitControls(cam, cv); ctl.enableDamping = true; ctl.dampingFactor = .07; ctl.enablePan = false; ctl.enableZoom = false; ctl.minPolarAngle = .75; ctl.maxPolarAngle = 1.5; ctl.target.set(0, .52, 0);
  ctl.autoRotate = !calm; ctl.autoRotateSpeed = .7; cv.style.touchAction = "pan-y"; ctl.addEventListener("start", () => { ctl.autoRotate = false; $("#w3-hint").classList.add("gone"); });
  const az = -.72; cam.position.set(Math.sin(az), .2, Math.cos(az)).normalize();

  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const g = await loader.loadAsync(cv.dataset.model, (e) => { if (e.total) box.style.setProperty("--p", Math.min(1, e.loaded / e.total)); });
  const car = g.scene, b = new Box3().setFromObject(car), mid = b.getCenter(new Vector3()); car.position.set(-mid.x, -b.min.y, -mid.z);
  const film = new MeshPhysicalMaterial({ envMapIntensity: 1 }), roof = film.clone(), trim = new MeshPhysicalMaterial({ color: "#08080a", roughness: .38, clearcoat: .6, clearcoatRoughness: .15 });
  const glass = new MeshPhysicalMaterial({ transparent: true, metalness: 0, roughness: .02, clearcoat: 1, clearcoatRoughness: .01, depthWrite: false });
  let rim; const now = new Color(), nowRoof = new Color();
  car.traverse((o) => { if (!o.isMesh) return; const n = o.material.name || "", pn = (o.name + " " + (o.parent && o.parent.name));
    if (/^Paint/.test(n)) o.material = /BodyRoofPanel/.test(pn) ? roof : /^Paint 2/.test(n) && !/Handle02/.test(pn) ? trim : film;
    else if (n === "Glass") { o.material = glass; o.renderOrder = 3; }
    else if (n === "Rim2") { rim = rim || new MeshStandardMaterial({ metalness: 1, roughness: .22, color: "#c9ccd1" }); o.material = rim; }
    else if (n === "Headlight") { o.material = new MeshBasicMaterial({ color: new Color(3.2, 3.1, 2.9) }); }
    else if (n === "Brakelight") { o.material = new MeshBasicMaterial({ color: new Color(1.6, .05, .03) }); } });
  sc.add(car);
  // дзеркальне відображення: та сама модель догори дриґом під напівпрозорою підлогою
  const mir = new Group(), cl = car.clone(); cl.traverse((o) => { if (o.isMesh && (o.material.isMeshBasicMaterial || /light/i.test(o.material.name + o.name + o.parent.name))) o.visible = false; }); mir.add(cl); mir.scale.y = -1; sc.add(mir);
  const floor = new Mesh(new PlaneGeometry(30, 30), new ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: "varying vec3 w; void main(){ w=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }",
    fragmentShader: `varying vec3 w; void main(){ float R=length(w.xz); vec2 e=max(abs(w.xz)-vec2(.72,1.75),0.); float sh=exp(-dot(e,e)*9.); vec3 c=vec3(.043,.043,.047)+vec3(.035,.035,.038)*exp(-R*R*.12); c*=1.-.8*sh;
      float d=abs(R-2.95), px=fwidth(R); float ring=smoothstep(.012+px,.0,d)+.10*exp(-d*9.); c+=vec3(1.,.97,.93)*ring*.75; float cam=1.-smoothstep(4.5,8.5,R); gl_FragColor=vec4(c,mix(1.,.86,cam*(1.-ring*.5))*1.); gl_FragColor.a*=1.-smoothstep(6.5,11.,R)*.0; float f=smoothstep(3.4,8.,R); gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.043,.043,.047),f); }` }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = .001; floor.renderOrder = 1; sc.add(floor);
  // під підлогою тло збігається з тлом сторінки
  sc.background = new Color("#0B0B0C");

  let fromC = null, tA = 0;
  apply3d = () => {
    const [, , hex, met, sh] = COLORS.find((x) => x[0] === st.c), [, ro, cc, cr] = FIN[st.f];
    fromC = film.userData.init ? film.color.clone() : null; now.set(hex); nowRoof.set(st.roof ? "#050506" : hex); film.userData.init = 1; roof.userData.from = roof.color.clone(); tA = performance.now();
    for (const m of [film, roof]) { const dark = m === roof && st.roof; m.metalness = dark ? 0 : met; m.roughness = ro + (met && st.f === "gloss" ? 0 : .06); m.clearcoat = cc; m.clearcoatRoughness = cr; m.iridescence = sh && !dark ? 1 : 0; m.iridescenceIOR = 1.9; m.iridescenceThicknessMinimum = 260; m.iridescenceThicknessMaximum = 420; m.needsUpdate = true; }
    glass.color.set(st.tint ? "#030304" : "#10151a"); glass.opacity = st.tint ? .94 : .42; rim && rim.color.set(st.rim ? "#0b0b0d" : "#c9ccd1"); if (rim) rim.roughness = st.rim ? .35 : .22; dirty();
  };
  let W = 0, H = 0, seen = true, raf = 0, still = 0;
  const fit = () => { const q = box.getBoundingClientRect(); if (!q.width) return; W = q.width; H = q.height; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setSize(W, H, false); cam.aspect = W / H;
    const half = Math.tan(cam.fov * Math.PI / 360), dist = Math.max((W > 700 ? 2.75 : 2.5) / (half * cam.aspect), 1.35 / half); const d = cam.position.clone().sub(ctl.target).normalize().multiplyScalar(dist); if (!fit.on) d.set(Math.sin(az) * Math.cos(.17), Math.sin(.17), Math.cos(az) * Math.cos(.17)).multiplyScalar(dist); fit.on = 1;
    ctl.minDistance = ctl.maxDistance = dist; cam.position.copy(ctl.target).add(d); cam.updateProjectionMatrix(); dirty(); };
  const tick = () => { raf = 0; if (!seen) return; const k = Math.min(1, (performance.now() - tA) / 420), e = 1 - (1 - k) ** 3;
    if (fromC) film.color.copy(fromC).lerp(now, e); else film.color.copy(now); roof.color.copy(fromC ? roof.userData.from : nowRoof).lerp(nowRoof, e);
    const mv = ctl.update(); r.render(sc, cam); still = mv || k < 1 || ctl.autoRotate ? 0 : still + 1; if (still < 4 && !raf) raf = requestAnimationFrame(tick); };
  dirty = () => { still = 0; if (!raf) raf = requestAnimationFrame(tick); };
  ctl.addEventListener("start", dirty); cv.addEventListener("pointermove", (e) => { if (e.buttons || e.pointerType === "touch") dirty(); });
  apply3d(); fit(); new ResizeObserver(fit).observe(box);
  new IntersectionObserver((x) => { seen = x[0].isIntersecting; if (seen) dirty(); }).observe(box);
  cv.addEventListener("keydown", (e) => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!s) return; e.preventDefault(); ctl.autoRotate = false; const p = cam.position.clone().sub(ctl.target).applyAxisAngle(new Vector3(0, 1, 0), s * .2); cam.position.copy(ctl.target).add(p); dirty(); });
  r.render(sc, cam); box.classList.add("ready");
}
start().catch((e) => { console.warn("wrap3d", e); box.classList.add("fail"); });
