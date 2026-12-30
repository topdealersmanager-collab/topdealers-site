/* 3D-студія Top Dealers. Чистий WebGL без бібліотек.
   Авто — реальне фото, вирізане з фону й натягнуте на об'єм: з розміру коліс на фото відновлено камеру (висота, фокус, горизонт),
   тому авто стоїть на підлозі залу в метрах, має правильне дзеркальне відображення й живе за рухом камери. */
(() => {
  const root = document.getElementById("studio"); if (!root) return;
  const cv = document.getElementById("st-c"), info = document.getElementById("st-info"), list = document.getElementById("st-list");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const all = window.STUDIO_CARS || [];
  let set = [], idx = -1, gl = null;

  /* ---------- Геометрія авто ---------- */
  const N = 72;
  function build(c) {
    const D = .75, t = (v) => c.f * c.cam / (v - c.hz), X = (u, tt) => (u - c.cx) / c.f * tt;
    const F = [X(c.uf, t(c.vf)), t(c.vf)], R = [X(c.ur, t(c.vr)), t(c.vr)];
    let dx = R[0] - F[0], dz = R[1] - F[1]; const L = Math.hypot(dx, dz); dx /= L; dz /= L;
    let nx = -dz, nz = dx; if (nz < 0) { nx = -nx; nz = -nz; }        // углиб кадру — до дальнього борту
    const P = (a, b) => [F[0] + dx * a + nx * b, F[1] + dz * a + nz * b];
    // контур авто в плані: перед (із заокругленим кутом) → борт → корма
    const pts = [P(-.75, 2.1), P(-.88, 1.5), P(-.92, .95), P(-.88, .5), P(-.72, .2), P(-.42, .04), P(0, 0), P(L, 0), P(L + .55, .05), P(L + .85, .35), P(L + .95, 1)];
    const hit = (u) => { const r = (u - c.cx) / c.f; let best = 1e9;
      for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], da = a[0] - r * a[1], db = b[0] - r * b[1];
        if ((da <= 0) !== (db <= 0)) { const k = da / (da - db); best = Math.min(best, a[1] + (b[1] - a[1]) * k); } }
      return best < 1e9 ? best : null; };
    let ts = []; for (let i = 0; i <= N; i++) ts.push(hit(c.w * i / N));
    const fi = ts.findIndex((x) => x != null); let li = ts.length - 1; while (ts[li] == null) li--;
    ts = ts.map((x, i) => (x != null ? x : i < fi ? ts[fi] : ts[li]));
    for (let k = 0; k < 2; k++) ts = ts.map((x, i) => (ts[Math.max(0, i - 1)] + 2 * x + ts[Math.min(N, i + 1)]) / 4);
    const mid = P(L / 2, .95), v = [];
    for (let i = 0; i <= N; i++) { const u = c.w * i / N, x = X(u, ts[i]) - mid[0], z = -(ts[i] - mid[1]);
      for (const q of [0, 1]) v.push(x, c.cam - ((q ? c.h : 0) - c.hz) / c.f * ts[i], z, i / N, q); }
    const lt = hit(c.lamp[0]) || F[1];
    return { v: new Float32Array(v), eye: [-mid[0], c.cam, mid[1]], dir: [dx, -dz], side: [nx, -nz], len: L,
      a: [F[0] - mid[0], -(F[1] - mid[1])], lamp: [X(c.lamp[0], lt) - mid[0], c.cam - (c.lamp[1] - c.hz) / c.f * lt, -(lt - mid[1])] };
  }

  /* ---------- Шейдери ---------- */
  const HEX = `
  // відстань до ребра шестикутної сітки (сторона ~1)
  float hexEdge(vec2 p){ const vec2 s=vec2(1.7320508,3.); vec2 h=s*.5; vec2 a=mod(p,s)-h, b=mod(p-h,s)-h; vec2 g=dot(a,a)<dot(b,b)?a:b; g=abs(g);
    return .8660254-max(g.x, dot(g,vec2(.5,.8660254))); }
  float led(vec2 xz, float blur, float t){ float d=hexEdge(xz/1.55+vec2(.866,.1))*1.55;
    float w=.026+blur; float core=smoothstep(w,w*.25,d)*(.026/(.026+blur*.55)); float glow=.05/(d*d*7.+.12+blur);
    float far=exp(-pow(length((xz-vec2(0.,-3.))/vec2(12.,15.)),2.5));
    return (core*1.25+glow*.22)*far*t; }`;
  const VS = `attribute vec3 p; attribute vec2 uv; uniform mat4 M; uniform vec3 eye,off; uniform float mir; varying vec2 q; varying vec3 w; varying float hy;
  void main(){ vec3 a=p+off; hy=a.y; a.y*=mir; w=a; q=uv; gl_Position=M*vec4(a-eye,1.); }`;
  const ROOM = `precision highp float; varying vec3 w; varying vec2 q; uniform vec3 eye; uniform float kind,light,wave,dim; uniform vec2 ca,cd,cs; uniform float cl,shade; ${HEX}
  float n2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  void main(){
    float on=light*(.86+.14*sin(wave*6.283-length(w.xz)*.25)); vec3 col=vec3(0.);
    if(kind<.5){ float dist=length(w-eye); col=vec3(.012,.0125,.014)+vec3(1.,.985,.96)*led(w.xz,dist*.0012,on); }
    else if(kind<1.5){ // підлога: полірований темний камінь
      vec3 v=w-eye; float dist=length(v); vec3 r=normalize(vec3(v.x,-v.y,v.z)); vec2 h=w.xz+r.xz*(4.3/max(r.y,.02));
      float fr=pow(1.-r.y,3.); float refl=led(h,.05+min(4.3/max(r.y,.02),30.)*.012,on);
      float pool=exp(-dot(w.xz*vec2(.26,.3),w.xz*vec2(.26,.3)));
      col=vec3(.016,.0165,.019)+vec3(.05,.051,.055)*pool*on; col+=vec3(1.,.985,.96)*refl*(.1+.5*fr);
      float R=length(w.xz), pw=fwidth_(dist); float ring=smoothstep(.022+pw,.0,abs(R-3.35)); col+=vec3(1.,.97,.93)*(ring*.85+.012/(pow(abs(R-3.35),1.5)*6.+.05))*on*.8;
      // контактна тінь під авто
      vec2 k=w.xz-ca; float a=dot(k,cd), b=dot(k,cs); vec2 e=max(vec2(max(-.75-a,a-cl-.8),max(-.02-b,b-1.85)),0.); float sh=exp(-dot(e,e)*26.);
      col*=1.-.93*sh*shade; col*=mix(1.,exp(-max(dist-9.,0.)*.09),1.); }
    else { float y=w.y/4.3; col=vec3(.012,.0125,.014)+vec3(.05,.05,.053)*on*(pow(1.-abs(y-1.),3.)*.75+pow(1.-y,5.)*.35); }
    col+=(n2(gl_FragCoord.xy)-.5)*.006; col*=dim; gl_FragColor=vec4(pow(max(col,0.),vec3(.86)),1.); }`.replace("fwidth_(dist)", "dist*.0016");
  const CAR = `precision highp float; varying vec2 q; varying vec3 w; varying float hy; uniform sampler2D tx; uniform vec3 e0,cof; uniform vec4 kf; uniform float a,mir,sweep,lit; uniform vec2 cd;
  void main(){ if(mir<0. && hy<0.) discard; float up=max(hy,0.); vec3 d=vec3(w.x,hy,w.z)-cof-e0; vec2 tq=vec2(kf.y-kf.x*d.x/d.z, kf.w+kf.z*d.y/d.z); if(tq.y<0.||tq.y>1.) discard; vec4 c=texture2D(tx,tq,mir<0.?1.2+up*2.2:-.35);
    vec3 col=c.rgb; float l=dot(col/max(c.a,.01),vec3(.33)); float s=dot(w.xz,cd)-w.y*.55-sweep;
    col+=c.a*vec3(1.,.985,.95)*exp(-s*s*5.)*(.05+.5*l)*step(0.,mir+1.); col*=1.2*lit; float al=a;
    if(mir<0.) al*=.5*exp(-up*1.5);
    gl_FragColor=vec4(col,c.a)*al; }`;
  const GLOW = `precision mediump float; varying vec2 q; uniform float a; void main(){ vec2 p=q*2.-1.; float r=length(p); float g=pow(max(1.-r,0.),3.)*.55+.0022/(p.y*p.y*14.+.012)*pow(max(1.-abs(p.x),0.),3.); gl_FragColor=vec4(vec3(1.,.97,.9)*g*a,0.); }`;

  let headY = 0, pr = {}, buf = {}, W = 0, H = 0, dpr = 1;
  function prog(vs, fs) { const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.bindAttribLocation(p, 0, "p"); gl.bindAttribLocation(p, 1, "uv"); gl.linkProgram(p);
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u }; }
  function mesh(a) { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); return { b, n: a.length / 5 }; }
  function draw(m, mode) { gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); gl.drawArrays(mode || gl.TRIANGLE_STRIP, 0, m.n); }
  const quad = (a, b, c, d) => new Float32Array([...a, 0, 0, ...b, 1, 0, ...c, 0, 1, ...d, 1, 1]);

  function init() {
    gl = cv.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance" }); if (!gl) return false;
    pr.room = prog(VS, ROOM); pr.car = prog(VS, CAR); pr.glow = prog(VS, GLOW);
    const S = 26, Y = 4.3, Zb = -15, Zf = 14;
    buf.floor = mesh(quad([-S, 0, Zb], [S, 0, Zb], [-S, 0, Zf], [S, 0, Zf])); buf.ceil = mesh(quad([-S, Y, Zb], [S, Y, Zb], [-S, Y, Zf], [S, Y, Zf]));
    buf.back = mesh(quad([-S, 0, Zb], [S, 0, Zb], [-S, Y, Zb], [S, Y, Zb]));
    buf.sp = mesh(quad([-1, -1, 0], [1, -1, 0], [-1, 1, 0], [1, 1, 0]));
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); gl = null; still(); });
    return true;
  }
  function load(k) {
    const s = set[k]; if (!s || s.wait) return s && s.wait;
    return s.wait = new Promise((ok) => { const im = new Image(); im.onload = async () => { try { await im.decode(); } catch (e) {}
      if (gl) { s.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        s.m = mesh(s.g.v); } ok(); }; im.onerror = ok; im.src = `assets/studio/${s.c.id}.webp`; }); }

  /* ---------- Кадр: камера стоїть там, звідки знімали фото; масштаб і зсув кадру — під екран ---------- */
  function frame(s) {
    const c = s.c, port = W < 760, land = !port && H < 620;
    const tw = port ? W * .97 : Math.min(W * .6, H * (land ? .9 : 1.02), 1180);
    const base = port ? H * .585 : H * .745;                                  // лінія, де передні колеса торкаються підлоги
    const k = Math.min(tw / c.w, port ? 9 : (base - headY - 14) / c.vf);        // дах не заходить на заголовок
    return { F: c.f * k, px: W / 2 - (c.w / 2 - c.cx) * k, py: base - (c.vf - c.hz) * k, eye: s.g.eye };
  }
  const mix = (a, b, t) => a + (b - a) * t, out = (t) => 1 - Math.pow(1 - t, 3.2), cl = (t) => Math.max(0, Math.min(1, t));
  let cam = null, from = null, prev = -1, dirn = 1, t0 = 0, mx = 0, my = 0, cx = 0, cy = 0, seen = true, raf = 0, awake = 0, sway = matchMedia("(pointer: coarse)").matches;
  const DUR = 1500;

  function render(now) {
    raf = 0; if (!gl || !set[idx]) return;
    const s = set[idx], p = calm ? 1 : cl((now - t0) / DUR), e = out(p), tgt = frame(s);
    cam = from && p < 1 ? { F: mix(from.F, tgt.F, e), px: mix(from.px, tgt.px, e), py: mix(from.py, tgt.py, e), eye: tgt.eye.map((v, i) => mix(from.eye[i], v, e)) } : tgt;
    const sw = sway && !calm ? Math.sin((now - t0) / 1900) * .55 : 0;
    cx += (mx + sw - cx) * .06; cy += (my - cy) * .06;
    const ox = cx * .42, oy = -cy * .1, eye = [cam.eye[0] + ox, Math.max(.45, cam.eye[1] + oy), cam.eye[2]];
    const px = cam.px + cam.F * ox / cam.eye[2] , py = cam.py - cam.F * oy / cam.eye[2];
    const n = .1, fz = 80, l = -px * n / cam.F, r = (W - px) * n / cam.F, tp = py * n / cam.F, bt = -(H - py) * n / cam.F;
    const M = [2 * n / (r - l), 0, 0, 0, 0, 2 * n / (tp - bt), 0, 0, (r + l) / (r - l), (tp + bt) / (tp - bt), -(fz + n) / (fz - n), -1, 0, 0, -2 * fz * n / (fz - n), 0];
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(.02, .02, .022, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    const wave = p < 1 ? p : 0, light = first ? cl((now - tFirst) / 900) : 1, arrive = s.tex ? 1 : 0;
    const inS = 5.2 * dirn * (1 - e), inA = arrive * cl((p - .12) / .45), outS = -2.4 * dirn * cl(p / .4) ** 1.4, outA = 1 - cl(p / .3);
    const use = (o) => { gl.useProgram(o.p); gl.uniformMatrix4fv(o.u.M, false, M); gl.uniform3fv(o.u.eye, eye); if (o.u.off) gl.uniform3f(o.u.off, 0, 0, 0); gl.uniform1f(o.u.mir, 1); };
    gl.blendFunc(gl.ONE, gl.ZERO); use(pr.room); const R = pr.room.u;
    gl.uniform1f(R.light, light); gl.uniform1f(R.wave, wave); gl.uniform1f(R.dim, 1);
    const sh = outA > .4 && set[prev] ? [set[prev].g, outS, outA] : [s.g, inS, inA];
    gl.uniform2f(R.ca, sh[0].a[0] + sh[0].dir[0] * sh[1], sh[0].a[1] + sh[0].dir[1] * sh[1]); gl.uniform2fv(R.cd, sh[0].dir); gl.uniform2fv(R.cs, sh[0].side); gl.uniform1f(R.cl, sh[0].len); gl.uniform1f(R.shade, sh[2]);
    for (const [k, b] of [[2, buf.back], [0, buf.ceil], [1, buf.floor]]) { gl.uniform1f(R.kind, k); draw(b); }
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const car = (q, sft, al, swp, lit) => { if (!q || !q.tex || al <= .003) return; use(pr.car); const U = pr.car.u; gl.bindTexture(gl.TEXTURE_2D, q.tex);
      for (const n of [U.off, U.cof]) gl.uniform3f(n, q.g.dir[0] * sft, 0, q.g.dir[1] * sft); gl.uniform3fv(U.e0, q.g.eye); gl.uniform4f(U.kf, q.c.f / q.c.w, q.c.cx / q.c.w, q.c.f / q.c.h, q.c.hz / q.c.h); gl.uniform1f(U.a, al); gl.uniform1f(U.lit, lit); gl.uniform1f(U.sweep, swp); gl.uniform2fv(U.cd, q.g.dir);
      for (const m of [-1, 1]) { gl.uniform1f(U.mir, m); draw(q.m); } };
    car(set[prev], outS, outA, 99, 1);
    car(s, inS, inA, p < 1 || idle(now) ? sweepAt(now) : 99, .35 + .65 * cl((p - .3) / .5));
    // фари вмикаються, коли авто стає на місце
    const fl = s.tex ? cl((p - .55) / .12) * (1 - .82 * cl((p - .7) / .3)) : 0;
    if (fl > .01 && !calm) { use(pr.glow); const z = -(s.g.lamp[2] + s.g.dir[1] * inS - eye[2]), g = .62;
      gl.uniform3f(pr.glow.u.off, 0, 0, 0); gl.uniform1f(pr.glow.u.a, fl * .8);
      const m = mesh(quad([s.g.lamp[0] + s.g.dir[0] * inS - g * 1.6, s.g.lamp[1] - g, eye[2] - z], [s.g.lamp[0] + s.g.dir[0] * inS + g * 1.6, s.g.lamp[1] - g, eye[2] - z], [s.g.lamp[0] + s.g.dir[0] * inS - g * 1.6, s.g.lamp[1] + g, eye[2] - z], [s.g.lamp[0] + s.g.dir[0] * inS + g * 1.6, s.g.lamp[1] + g, eye[2] - z]));
      draw(m); gl.deleteBuffer(m.b); }
    const moving = p < 1 || light < 1 || Math.abs(mx - cx) + Math.abs(my - cy) > .004 || idle(now) || (sway && now - t0 < 9000);
    if (moving && seen) wake();
  }
  // відблиск світла пробігає по кузову після приїзду
  const sweepAt = (now) => 4.5 - (now - t0 - 900) / 230, idle = (now) => !calm && now - t0 < 3200;
  let first = true, tFirst = 0;
  function wake() { if (!raf && gl) raf = requestAnimationFrame(render); }

  function resize() { const r = cv.parentNode.getBoundingClientRect(); W = r.width; H = r.height; const hd = cv.parentNode.querySelector(".st-head"); headY = hd.offsetTop + hd.offsetHeight; dpr = Math.min(devicePixelRatio || 1, W < 760 ? 2 : 1.75);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); wake(); }

  /* ---------- Показ авто ---------- */
  async function show(k, user) {
    k = Math.max(0, Math.min(set.length - 1, k)); if (k === idx || !set[k]) return;
    dirn = k > idx ? 1 : -1; const was = idx; idx = k; text(k, was < 0);
    if (!gl) return still();
    const want = k; await load(k); if (idx !== want) return;
    from = cam; prev = was; t0 = performance.now(); if (first && !tFirst) tFirst = t0; wake();
    load(k + 1); load(k - 1);
  }
  function text(k, now) {
    const c = set[k].d; document.querySelectorAll("#st-list button").forEach((b, i) => { b.classList.toggle("on", i === k); b.setAttribute("aria-selected", i === k); });
    document.getElementById("st-prev").disabled = !k; document.getElementById("st-next").disabled = k === set.length - 1;
    const put = () => { info.innerHTML = `<div><h2>${esc(c.title)}</h2><p class="m">${esc([c.year, meta(c)].filter(Boolean).join(", "))}</p></div><p class="p">${c.old_price && c.old_price > c.price ? `<s>${price(c.old_price)}</s>` : ""}${price(c.price)}</p><a class="btn" href="car.html?id=${c.id}">Детальніше про авто</a>`; info.classList.remove("out"); };
    if (now) return put(); info.classList.add("out"); clearTimeout(text.t); text.t = setTimeout(put, 330);
  }
  function still() { const im = document.getElementById("st-still"); cv.hidden = true; im.hidden = false; if (set[idx]) { im.src = `assets/studio/${set[idx].c.id}.webp`; im.alt = set[idx].d.title; } }

  /* Прокрутка гортає авто: секція вища за екран, сцена стоїть на місці */
  const step = () => innerHeight * .55;
  const go = (k) => { const top = root.getBoundingClientRect().top + scrollY; scrollTo({ top: top + Math.max(0, Math.min(set.length - 1, k)) * step(), behavior: calm ? "auto" : "smooth" }); };
  function onScroll() { if (!set.length) return; const y = -root.getBoundingClientRect().top; show(Math.round(Math.max(0, y) / step())); }

  function start(cars) {
    if (set.length) return;
    set = all.map((c) => ({ c, d: cars.find((x) => x.id === c.id) })).filter((x) => x.d).map((x) => ({ ...x, g: build(x.c) }));
    if (!set.length) return;
    root.style.height = `calc(100svh + ${(set.length - 1) * 55}vh)`;
    list.innerHTML = set.map((s, i) => `<button type="button" role="tab" data-k="${i}" aria-label="${esc(s.d.title)}">${esc(s.d.title.split(" ").slice(0, 3).join(" "))}</button>`).join("");
    list.onclick = (e) => { const b = e.target.closest("button"); if (b) go(+b.dataset.k); };
    document.getElementById("st-prev").onclick = () => go(idx - 1); document.getElementById("st-next").onclick = () => go(idx + 1);
    try { if (!init()) gl = null; } catch (e) { console.warn("studio", e); gl = null; }
    resize(); addEventListener("resize", resize); addEventListener("scroll", onScroll, { passive: true });
    const st = cv.parentNode;
    st.addEventListener("pointermove", (e) => { if (e.pointerType === "touch") return; mx = e.clientX / W * 2 - 1; my = e.clientY / H * 2 - 1; wake(); });
    st.addEventListener("pointerleave", () => { mx = my = 0; wake(); });
    let sx = null, sy = 0;
    st.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    st.addEventListener("touchmove", (e) => { if (sx == null) return; mx = -(e.touches[0].clientX - sx) / W * 2; wake(); }, { passive: true });
    st.addEventListener("touchend", (e) => { if (sx == null) return; const d = e.changedTouches[0].clientX - sx, v = e.changedTouches[0].clientY - sy; sx = null; mx = 0; wake();
      if (Math.abs(d) > 46 && Math.abs(d) > Math.abs(v) * 1.4) go(idx + (d < 0 ? 1 : -1)); }, { passive: true });
    addEventListener("keydown", (e) => { if (!seen || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return; if (e.key === "ArrowRight") go(idx + 1); if (e.key === "ArrowLeft") go(idx - 1); });
    new IntersectionObserver((x) => { seen = x[0].isIntersecting; if (seen) wake(); }).observe(st);
    onScroll();
  }
  document.addEventListener("td:cars", (e) => start(e.detail));
  if (typeof cars !== "undefined" && cars.length) start(cars);
})();
