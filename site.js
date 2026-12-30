/* Top Dealers — сайт. Авто беруться наживо з бота (той самий каталог, що в Telegram). */
const API = "https://worker-production-6816f790.up.railway.app";
const MANAGER = "topdealers_lviv";
const CATALOG_TG = "https://t.me/TDupload_bot?startapp=";
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const price = (n) => (n ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "$" : "");
const PAGE = document.body.dataset.page || "home";
// головна на комп'ютері: 10 авто плиткою, 6 — великими фото; на телефоні — 6
const homeLimit = () => ($("#cars") && $("#cars").classList.contains("compact") && matchMedia("(min-width: 1061px)").matches ? 10 : 6);
document.documentElement.classList.add("js");
if ("scrollRestoration" in history) history.scrollRestoration = "manual";  // на головній — кілька свіжих авто, усі — на сторінці «Авто в наявності»

/* ---------- Авто з бота ---------- */
let cars = [], usdRate = null, savedCtl = null;
async function loadCars() {
  try {
    let d = null;
    if (PAGE === "car") try { const k = JSON.parse(sessionStorage.getItem("td_cars") || "null"); if (k && Date.now() - k.t < 180000 && k.d.cars.some((c) => c.id === +new URLSearchParams(location.search).get("id"))) d = k.d; } catch (e) { /* */ }
    if (!d) { d = await (await fetch(`${API}/api/public/cars`)).json(); try { sessionStorage.setItem("td_cars", JSON.stringify({ t: Date.now(), d })); } catch (e) { /* */ } }
    cars = (d.cars || []).filter((c) => c.status !== "sold");
    const w = $("#why-sold");
    if (w && d.sold_total) w.textContent = String(d.sold_total).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    usdRate = d.usd_rate || null;
    setupExtras(d);
  } catch (e) {
    if (PAGE === "home") setHero();
    if ($("#cars")) $("#cars").innerHTML = '<p class="empty">Не вдалося завантажити авто. Подивіться їх у нашому Telegram-каналі.</p>';
    return;
  }
  document.dispatchEvent(new CustomEvent("td:cars", { detail: cars }));
  if (PAGE === "home") { setHero(); renderBrands(); }
  if (PAGE === "cars") setupTools();
  setPickPhotos();
  if ($("#cars")) renderCars();
}
function photo(url) { return url ? (url.startsWith("http") ? url : API + url) : ""; }
function meta(c) { return [c.mileage, c.fuel && (c.fuel + (c.volume ? " " + c.volume + " л" : "")), c.drive && c.drive + " привід"].filter(Boolean).join(", "); }

/* ---------- Перший екран: відео на весь екран (assets/hero-videos.js) з плитками-перемикачами внизу.
   Поки відео не додано — так само гортаються фото авто з наявності. ---------- */
function ytId(u) {
  const m = String(u || "").match(/(?:youtu\.be\/|v=|shorts\/|embed\/|live\/)([\w-]{11})/);
  return m ? m[1] : (/^[\w-]{11}$/.test(u || "") ? u : "");
}
function heroSlides() {
  const vids = (window.HERO_VIDEOS || []).map((v) => {
    const id = ytId(v.youtube);
    if (v.mp4) return { kind: "mp4", src: v.mp4, poster: v.poster || (id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : ""), title: v.title || "", heading: v.heading, text: v.text, yt: id, full: v.full };
    if (id) return { kind: "yt", src: id, poster: v.poster || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, title: v.title || "", heading: v.heading, text: v.text, yt: id, full: v.full };
    return null;
  }).filter(Boolean);
  if (vids.length) return vids;
  return cars.filter((c) => c.photos.length).slice(0, 6).map((c) => ({ kind: "photo", src: photo(c.photos[0]), poster: photo(c.photos[0]), title: c.title, car: c.id }));
}
let heroIdx = -1, heroTimer = null, heroSl = [], heroDef = null, heroPaused = false, heroLeft = 0;
function setHero() {
  const bg = $("#hero-bg"), reel = $("#hero-reel"), row = $("#reel-row");
  if (!bg || heroSl.length) return;
  heroSl = heroSlides();
  if (!heroSl.length) return;
  if (heroSl.length > 1) {
    row.innerHTML = heroSl.map((s, k) => `<button class="reel-t${s.kind === "photo" ? "" : " vid"}" type="button" role="tab" data-k="${k}" aria-label="${esc(s.title || "Відео " + (k + 1))}">
      <img src="${esc(s.poster)}" alt="" loading="lazy"><span class="reel-ttl">${esc(s.title)}</span><span class="reel-ic"><svg class="ic-play"><use href="#i-play"/></svg><svg class="ic-pause"><use href="#i-pause"/></svg></span><i class="reel-bar"><b></b></i></button>`).join("");
    reel.hidden = false;
    row.onclick = (e) => { const t = e.target.closest(".reel-t"); if (!t) return; +t.dataset.k === heroIdx ? heroPause() : heroShow(+t.dataset.k, true); };
  }
  const h1 = $("#hero h1"), lead = $("#hero .hero-lead");
  heroDef = { h: h1.innerHTML, t: lead.innerHTML };
  const full = $("#hero-full");
  full.onclick = () => {
    const s = heroSl[heroIdx];
    if (!s) return;
    if (s.kind === "photo") { location.href = `car.html?id=${s.car}`; return; }
    openVideo(s);
  };
  heroShow(0);
}
function heroShow(k, user) {
  const bg = $("#hero-bg"), s = heroSl[k];
  if (!s || (k === heroIdx && !user)) return;
  heroIdx = k; heroPaused = false;
  clearTimeout(heroTimer);
  $("#hero").classList.remove("paused");
  // заголовок і текст — свої для кожного відео (heading / text у hero-videos.js)
  const h1 = $("#hero h1"), lead = $("#hero .hero-lead");
  const nh = s.heading ? esc(s.heading).replace(/\n/g, "<br>") : heroDef.h, nt = s.text ? esc(s.text) : heroDef.t;
  if (h1.innerHTML !== nh || lead.innerHTML !== nt) {
    const box = $("#hero .hero-in");
    box.classList.add("swap");
    setTimeout(() => { h1.innerHTML = nh; lead.innerHTML = nt; box.classList.remove("swap"); }, reduced ? 0 : 350);
  }
  let layer;
  if (s.kind === "mp4") {
    layer = document.createElement("video");
    Object.assign(layer, { muted: true, playsInline: true, autoplay: true, preload: "auto", poster: s.poster || "" });
    layer.setAttribute("muted", ""); layer.setAttribute("playsinline", "");
    layer.src = s.src;
    layer.addEventListener("loadeddata", () => layer.classList.add("on"), { once: true });
    layer.addEventListener("timeupdate", () => heroBar(layer.duration ? layer.currentTime / layer.duration : 0));
    layer.addEventListener("ended", heroNext);
    layer.addEventListener("error", () => { layer.classList.add("on"); heroTimer = setTimeout(heroNext, 6000); }, { once: true });
  } else if (s.kind === "yt") {
    layer = document.createElement("div");
    layer.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${s.src}?enablejsapi=1&autoplay=1&mute=1&controls=0&loop=1&playlist=${s.src}&playsinline=1&rel=0&modestbranding=1&disablekb=1&iv_load_policy=3" allow="autoplay; encrypted-media" tabindex="-1" title=""></iframe>`;
    layer.classList.add("yt");
    setTimeout(() => layer.classList.add("on"), 900);  // даємо плеєру стартувати, щоб не блимав чорним
    heroTimed(25000);
  } else {
    layer = document.createElement("div");
    layer.style.backgroundImage = `url('${s.src}')`;
    const img = new Image();
    img.onload = img.onerror = () => layer.classList.add("on");
    img.src = s.src;
    heroTimed(7000);
  }
  layer.classList.add("sl");
  bg.appendChild(layer);
  // iPhone в режимі енергозбереження / Telegram-браузер можуть не дати запустити відео — тоді показуємо обкладинку й гортаємо далі за таймером
  if (s.kind === "mp4") layer.play().catch(() => { layer.classList.add("on", "still"); heroTimed(7000); });
  [...bg.children].slice(0, -1).forEach((old) => { old.classList.add("out"); setTimeout(() => old.remove(), 1400); });
  // плитки: активна + прокрутка рядка до неї
  const row = $("#reel-row");
  if (row) {
    [...row.children].forEach((t, j) => { t.classList.toggle("on", j === k); t.setAttribute("aria-selected", j === k); t.querySelector(".reel-bar b").style.width = "0"; });
    const t = row.children[k];
    if (t) row.scrollTo({ left: t.offsetLeft - (row.clientWidth - t.offsetWidth) / 2, behavior: reduced ? "auto" : "smooth" });
  }
  const full = $("#hero-full");
  full.hidden = false;
  full.querySelector("span").textContent = s.kind === "photo" ? "Відкрити це авто" : "Дивитися відео повністю";
  full.querySelector("svg").style.display = s.kind === "photo" ? "none" : "";
}
function heroTimed(ms, from = 0) {
  if (heroSl.length < 2 || reduced) return;
  const t0 = performance.now() - from * ms;
  const tick = () => {
    if (heroSl[heroIdx] && heroSl[heroIdx].kind !== "mp4" && !heroPaused) {
      const p = (performance.now() - t0) / ms;
      heroLeft = p;
      heroBar(p);
      if (p >= 1) return heroNext();
      heroTimer = setTimeout(tick, 100);
    }
  };
  heroTimer = setTimeout(tick, 100);
}
function heroBar(p) {
  const t = $("#reel-row") && $("#reel-row").children[heroIdx];
  if (t) t.querySelector(".reel-bar b").style.width = Math.min(100, p * 100) + "%";
}
function heroNext() {
  if (heroSl.length < 2) { const v = $("#hero-bg video:last-child"); if (v) { v.currentTime = 0; v.play().catch(() => {}); } return; }
  heroShow((heroIdx + 1) % heroSl.length);
}
// пауза / продовження — натиск на активну плитку
function heroPause() {
  const s = heroSl[heroIdx]; if (!s) return;
  heroPaused = !heroPaused;
  $("#hero").classList.toggle("paused", heroPaused);
  const v = $("#hero-bg video:last-child"), f = $("#hero-bg .sl:last-child iframe");
  if (v) heroPaused ? v.pause() : v.play().catch(() => {});
  if (f) f.contentWindow.postMessage(JSON.stringify({ event: "command", func: heroPaused ? "pauseVideo" : "playVideo", args: [] }), "*");
  clearTimeout(heroTimer);
  if (!heroPaused && s.kind !== "mp4") heroTimed(s.kind === "yt" ? 25000 : 7000, heroLeft);
}
// повне відео зі звуком
function openVideo(s) {
  const box = $("#vplay"), fr = $("#vplay-frame");
  const yt = ytId(s.full) || s.yt;
  if (yt) fr.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0&playsinline=1" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen title="${esc(s.title)}"></iframe>`;
  else if (s.full && /^https?:/.test(s.full) && !/\.mp4(\?|$)/.test(s.full)) { window.open(s.full, "_blank", "noopener"); return; }
  else fr.innerHTML = `<video src="${esc(s.full || s.src)}" controls autoplay playsinline></video>`;
  box.hidden = false;
  document.body.style.overflow = "hidden";
  const bgv = $("#hero-bg video:last-child"); if (bgv) bgv.pause();
  clearTimeout(heroTimer);
}
function closeVideo() {
  const box = $("#vplay");
  if (!box || box.hidden) return;
  box.hidden = true; $("#vplay-frame").innerHTML = "";
  document.body.style.overflow = "";
  const bgv = $("#hero-bg video:last-child"); if (bgv) bgv.play().catch(() => {});
  else if (heroSl[heroIdx] && !heroPaused) heroTimed(heroSl[heroIdx].kind === "yt" ? 25000 : 7000, heroLeft);
}
if ($("#vplay")) {
  $("#vplay-close").onclick = closeVideo;
  $("#vplay").addEventListener("click", (e) => { if (e.target.id === "vplay") closeVideo(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeVideo(); });
}

/* ---------- Обери свій автомобіль: марки з наявності ---------- */
function renderBrands() {
  const box = $("#brand-grid");
  if (!box) return;
  const cnt = {};
  cars.forEach((c) => { if (c.brand) cnt[c.brand] = (cnt[c.brand] || 0) + 1; });
  const list = Object.entries(cnt).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 15);
  if (!list.length) { box.innerHTML = '<p class="empty">Марки з’являться разом з авто.</p>'; return; }
  box.innerHTML = list.map(([b, n]) => {
    const key = b.toLowerCase().trim().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
    return `<a class="br" href="cars.html?brand=${encodeURIComponent(b)}" title="${esc(b)} — ${n} авто"><img src="assets/logos/${key}.webp" alt="${esc(b)}" loading="lazy" data-wm="${esc(b)}"><span class="cnt">${n}</span><span class="nm">${esc(b)}</span></a>`;
  }).join("");
  box.querySelectorAll("img").forEach((im) => im.onerror = () => { const w = document.createElement("span"); w.className = "wm"; w.textContent = im.dataset.wm; im.replaceWith(w); });
}

const st = { q: "", brand: "", model: "", fuel: "", drive: "", sort: "new", pmin: 0, pmax: 0, ymin: 0, ymax: 0 };
function modelOf(c) {
  const t = String(c.title || "").trim(), b = String(c.brand || "").trim();
  const rest = t.toLowerCase().startsWith(b.toLowerCase()) ? t.slice(b.length).trim() : t;
  return (rest.split(/\s+/)[0] || "").replace(/[,;]$/, "");
}
function fillSelect(el, label, values) {
  const cur = el.value;
  el.innerHTML = `<option value="">${label}</option>` + values.map((v) => `<option>${esc(v)}</option>`).join("");
  if (values.includes(cur)) el.value = cur;
}
function setupTools() {
  const uniq = (f, list) => [...new Set((list || cars).map(f).filter(Boolean))].sort((a, b) => String(a).localeCompare(String(b), "uk"));
  fillSelect($("#brand"), "Марка", uniq((c) => c.brand));
  fillSelect($("#fuel"), "Двигун", uniq((c) => c.fuel));
  fillSelect($("#drive"), "Привід", uniq((c) => c.drive && c.drive + " привід"));
  const models = () => {
    const m = $("#model");
    fillSelect(m, "Модель", st.brand ? uniq(modelOf, cars.filter((c) => c.brand === st.brand)) : []);
    m.disabled = !st.brand;
    if (!st.brand || m.value !== st.model) st.model = m.value;
  };
  const qp = new URLSearchParams(location.search);
  if (qp.get("brand")) { st.brand = qp.get("brand"); $("#brand").value = st.brand; if ($("#brand").value !== st.brand) st.brand = ""; }
  models();
  if (qp.get("model")) { $("#model").value = qp.get("model"); st.model = $("#model").value; }
  syncDD();
  const ps = cars.map((c) => c.price).filter(Boolean), ys = cars.map((c) => c.year).filter(Boolean);
  const ph = { pmin: ps.length ? Math.min(...ps) : "", pmax: ps.length ? Math.max(...ps) : "", ymin: ys.length ? Math.min(...ys) : "", ymax: ys.length ? Math.max(...ys) : "" };
  Object.keys(ph).forEach((k) => { const el = $("#" + k); if (el) { el.placeholder = ph[k]; el.oninput = () => { st[k] = +el.value.replace(/\D/g, "") || 0; renderCars(); }; } });
  $("#q").oninput = () => { st.q = $("#q").value.trim().toLowerCase(); renderCars(); };
  // повзунок вартості — синхронно з полями «від / до»
  const fs = $("#f-slide");
  if (fs && ps.length > 1) {
    const lo = Math.floor(Math.min(...ps) / 500) * 500, hi = Math.ceil(Math.max(...ps) / 500) * 500;
    const a = $("#fs-min"), b = $("#fs-max");
    [a, b].forEach((r) => { r.min = lo; r.max = hi; r.step = 500; });
    const money = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " $";
    const paint = () => {
      const x = +a.value, y = +b.value;
      $("#fs-fill").style.left = ((x - lo) / (hi - lo)) * 100 + "%";
      $("#fs-fill").style.right = (100 - ((y - lo) / (hi - lo)) * 100) + "%";
      $("#fs-val").textContent = `${money(x)} — ${money(y)}`;
    };
    window.__fsSync = () => { a.value = st.pmin || lo; b.value = st.pmax || hi; paint(); };
    const move = (e) => {
      let x = +a.value, y = +b.value;
      if (x > y) { if (e.target === a) a.value = x = y; else b.value = y = x; }
      st.pmin = x > lo ? x : 0; st.pmax = y < hi ? y : 0;
      $("#pmin").value = st.pmin || ""; $("#pmax").value = st.pmax || "";
      paint(); renderCars();
    };
    a.oninput = move; b.oninput = move;
    ["#pmin", "#pmax"].forEach((id) => $(id).addEventListener("input", () => window.__fsSync()));
    fs.hidden = false; window.__fsSync();
  }
  $("#brand").onchange = () => { st.brand = $("#brand").value; st.model = ""; models(); syncUrl(); renderCars(); };
  $("#model").onchange = () => { st.model = $("#model").value; syncUrl(); renderCars(); };
  $("#fuel").onchange = () => { st.fuel = $("#fuel").value; renderCars(); };
  $("#drive").onchange = () => { st.drive = $("#drive").value.replace(/ привід$/, ""); renderCars(); };
  $("#sort").onchange = () => { st.sort = $("#sort").value; renderCars(); };
  const syncUrl = () => { const u = new URLSearchParams(); if (st.brand) u.set("brand", st.brand); if (st.model) u.set("model", st.model); history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u : "")); };
  const rs = $("#f-reset");
  if (rs) rs.onclick = () => {
    Object.assign(st, { q: "", brand: "", model: "", fuel: "", drive: "", sort: "new", pmin: 0, pmax: 0, ymin: 0, ymax: 0 });
    document.querySelectorAll(".filters input").forEach((x) => x.value = "");
    document.querySelectorAll(".filters select").forEach((x) => x.value = x.id === "sort" ? "new" : "");
    models(); syncUrl(); renderCars(); syncDD(); if (window.__fsSync) window.__fsSync();
  };
  const sh = $("#f-show");
  const fm = $("#f-more"), box = $(".filters");
  if (fm) fm.onclick = () => { const on = box.classList.toggle("open"); fm.setAttribute("aria-expanded", on); };
  if (sh) sh.onclick = () => { if (fm) { box.classList.remove("open"); fm.setAttribute("aria-expanded", false); } $("#cars").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }); };
}
function listForPage() {
  if (listOverride) return listOverride;
  if (PAGE === "home") return cars.slice(0, homeLimit());
  let list = cars.filter((c) => (!st.brand || c.brand === st.brand)
    && (!st.model || modelOf(c) === st.model) && (!st.fuel || c.fuel === st.fuel) && (!st.drive || c.drive === st.drive)
    && (!st.q || `${c.year || ""} ${c.title}`.toLowerCase().includes(st.q))
    && (!st.pmin || (c.price || 0) >= st.pmin) && (!st.pmax || (c.price && c.price <= st.pmax))
    && (!st.ymin || (c.year || 0) >= st.ymin) && (!st.ymax || (c.year && c.year <= st.ymax)));
  const by = { cheap: (a, b) => (a.price || 1e12) - (b.price || 1e12), expensive: (a, b) => (b.price || 0) - (a.price || 0),
    year: (a, b) => (b.year || 0) - (a.year || 0), km: (a, b) => (a.mileage_km ?? 1e9) - (b.mileage_km ?? 1e9) }[st.sort];
  if (by) list = [...list].sort(by);
  return list;
}
function chips(c) {
  const eng = [c.volume && c.volume + " л", c.fuel].filter(Boolean).join(", ");
  return [["i-engine", eng], ["i-gauge", c.mileage], ["i-cal", c.year && c.year + " р."], ["i-drive", c.drive]]
    .filter((x) => x[1]).slice(0, 4).map(([i, v]) => `<span><i><svg><use href="#${i}"/></svg></i><em>${esc(v)}</em></span>`).join("");
}
const filtersOn = () => !!(st.q || st.brand || st.model || st.fuel || st.drive || st.pmin || st.pmax || st.ymin || st.ymax || (st.sort && st.sort !== "new"));
// фото картки плавно переходить у фото на сторінці авто (браузери з View Transitions)
const nameShot = (b) => { const im = b.querySelector(".car-ph img"); if (im) im.style.viewTransitionName = "carphoto"; };
const low = (x) => String(x || "").toLowerCase();
const facts = (c) => [c.year, c.mileage, [c.volume && c.volume + " л", low(c.fuel)].filter(Boolean).join(" "), c.drive && low(c.drive) + " привід"].filter(Boolean);
const cardHTML = (c) => `
    <article class="car${c.origin === "official" ? " isoff" : ""}" tabindex="0" role="button" aria-label="${esc((c.year ? c.year + " " : "") + c.title)}" data-id="${c.id}">
      <div class="car-ph">${c.photos.length ? `<div class="trk">${c.photos.slice(0, 8).map((u, i) => `<img src="${esc(photo(u))}" alt="${esc(c.title)}, фото ${i + 1}" loading="lazy" draggable="false">`).join("")}</div>${c.photos.length > 1 ? `<span class="dots">${c.photos.slice(0, 8).map((_, i) => `<i${i ? "" : ' class="on"'}></i>`).join("")}</span><button class="ph-nav prev" type="button" aria-label="Попереднє фото">‹</button><button class="ph-nav next" type="button" aria-label="Наступне фото">›</button>` : ""}` : ""}
        ${c.origin === "official" ? '<span class="offtab">Офіційний автомобіль</span>' : ""}${c.spin ? '<span class="tag360">360°</span>' : ""}<span class="shine" aria-hidden="true"></span></div>
      <h3 class="car-t"><a href="car.html?id=${c.id}">${esc(c.title)}</a></h3>
      <p class="car-m">${facts(c).map(esc).join(", ")}</p>
      <div class="car-b"><div><div class="car-p">${c.old_price ? `<s>${esc(price(c.old_price))}</s>` : ""}<span class="val">${esc(price(c.price))}</span></div>
      ${uah(c.price) ? `<div class="car-u">${uah(c.price)}</div>` : ""}</div>
      <button class="car-req" type="button">Заявка</button></div>
    </article>`;
function renderCars() {
  const list = listForPage();
  const n = cars.length;
  if ($("#stock-count")) $("#stock-count").textContent = n
    ? (PAGE === "home" ? `Свіжі надходження. Усього в наявності — ${n} авто.` : list.length === n ? `${n} авто` : `${list.length} з ${n}`)
    : "Зараз усі авто розпродані — нові з'являться в Telegram-каналі першими.";
  if ($("#more")) $("#more").textContent = n ? `Усі авто (${n})` : "Усі авто";
  if ($("#f-show")) $("#f-show").textContent = `Показати ${list.length} ${plural(list.length, "пропозицію", "пропозиції", "пропозицій")}`;
  if ($("#f-more")) { const k = ["fuel", "drive"].filter((x) => st[x]).length + (st.pmin || st.pmax ? 1 : 0) + (st.ymin || st.ymax ? 1 : 0); $("#f-more b").textContent = k || ""; }
  if (!list.length && $("#prem")) { $("#prem").hidden = $("#rest-h").hidden = true; }
  if (!list.length) { $("#cars").innerHTML = '<p class="empty">За цим запитом авто немає. Змініть фільтри або натисніть «Скинути».</p>'; return; }
  // найдорожчі авто — окремою добіркою з великими фото, поки фільтри не чіпали
  const prem = $("#prem"), top = prem && !filtersOn() && list.length > 6 ? [...list].filter((c) => c.price).sort((a, b) => b.price - a.price).slice(0, 3) : [];
  if (prem) { prem.hidden = !top.length; $("#prem-list").innerHTML = top.map(cardHTML).join(""); $("#rest-h").hidden = !top.length; }
  $("#cars").innerHTML = list.filter((c) => !top.includes(c)).map(cardHTML).join("");
  revealCars();
  document.querySelectorAll(".car").forEach((b) => {
    const c = cars.find((x) => x.id === +b.dataset.id);
    b.onclick = (e) => { if (e.target.closest("a")) { nameShot(b); return; } nameShot(b); openCar(c); };
    b.onkeydown = (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === b) { e.preventDefault(); openCar(c); } };
    b.querySelector(".car-req").onclick = (e) => {
      e.stopPropagation(); track(c.id, "site_lead");
      openLead({ direction: "sales", service: "Заявка на авто", title: "Заявка на авто", sub: `${c.year ? c.year + " " : ""}${c.title}${c.price ? ", " + price(c.price) : ""}`, car: c.id });
    };
    if (window.TDX) TDX.glow(b.querySelector(".car-ph"), c);
    cardSwipe(b); cardTilt(b.querySelector(".car-ph"));
  });
  if (savedCtl) savedCtl.refresh();
}
function plural(n, a, b, c) { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? a : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? b : c; }

/* ---------- Спільні функції з бота (extras.js): підбір, свайп, поділитися, пошуки, ніч, сезони, лічильник ---------- */
function setupExtras(d) {
  if (!window.TDX) return;
  TDX.init({ api: API, surface: "site", flags: d.features || {}, soldTotal: d.sold_total, cars: () => cars,
    openCar: (c) => openCar(c), photo,
    lead: (o) => openLead({ direction: "buyout", service: "Підбір авто", title: "Підберемо авто під вас", sub: o.comment }) });
  TDX.ambient($(".hero-stage"));
  TDX.counter($("#sold-line"));
  TDX.tools($("#tdx-tools"));
  if ($("#tdx-saved")) savedCtl = TDX.saved({ mount: $("#tdx-saved"),
    get: () => ({ q: st.q, brand: st.brand }),
    isDefault: (x) => !x.q && !x.brand,
    match: (x, c) => (!x.brand || c.brand === x.brand) && (!x.q || `${c.year || ""} ${c.title}`.toLowerCase().includes(x.q)),
    label: (x) => [x.brand, x.q && `«${x.q}»`].filter(Boolean).join(" · "),
    apply: (x) => { st.q = x.q || ""; st.brand = x.brand || ""; $("#q").value = st.q; $("#brand").value = st.brand; renderCars(); } });
}

/* ---------- Опис авто: абзаци по 1–2 речення, перший — головна думка; довгий згорнутий ---------- */
function descHtml(text) {
  if (!text) return "";
  const clean = String(text).replace(/\s+-\s+|(\S)-\s+/g, (m, a) => (a ? a + " — " : " — ")).replace(/\s+([.,!?])/g, "$1").trim();
  const paras = [];
  clean.split(/\n+/).map((x) => x.trim()).filter(Boolean).forEach((p) => {
    const sent = p.match(/[^.!?]+[.!?]+["»)]*\s*|[^.!?]+$/g) || [p];
    let cur = "";
    sent.forEach((x) => { if ((cur + x).length > 170 && cur) { paras.push(cur.trim()); cur = ""; } cur += x; });
    if (cur.trim()) paras.push(cur.trim());
  });
  const long = clean.length > 420;
  return `<div class="desc${long ? " cut" : ""}">${paras.map((p, i) => `<p${i ? "" : ' class="lead"'}>${esc(p)}</p>`).join("")}</div>
    ${long ? '<button class="desc-more" type="button">Читати повністю</button>' : ""}`;
}

/* ---------- Статистика для звітів власникам: відкриття авто й контакти з сайту ---------- */
function track(carId, type) {
  try { fetch(`${API}/api/public/event`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ car_id: carId, type }), keepalive: true }); } catch (e) {}
}

/* ---------- Картка авто ---------- */
let lastFocus = null;
function openCar(c) {
  if (!c) return;
  if (PAGE !== "car" || !window.__carId || window.__carId !== c.id) { location.href = `car.html?id=${c.id}`; return; }
}
function openSheet(c) {
  if (!c) return;
  track(c.id, "site_open");
  lastFocus = document.activeElement;
  const gw = $("#gal").parentNode;
  gw.querySelectorAll(".offtab, .gal-count").forEach((x) => x.remove());
  galFlow = makeFlow($("#gal"), c.photos.map(photo), { alt: c.title, onChange: (i) => { const k = gw.querySelector(".gal-count"); if (k) k.textContent = `${i + 1} / ${c.photos.length}`; } });
  if (c.photos.length > 1) gw.insertAdjacentHTML("beforeend", `<span class="gal-count">1 / ${c.photos.length}</span>`);
  if (c.origin === "official") gw.insertAdjacentHTML("beforeend", '<span class="offtab">Офіційний автомобіль</span>');
  const specs = [["Рік", c.year], ["Пробіг", c.mileage], ["Двигун", c.fuel && (c.fuel + (c.volume ? " " + c.volume + " л" : ""))], ["Привід", c.drive], ["Походження", c.origin_label], ["VIN", c.vin]]
    .filter((x) => x[1]);
  const text = `Вітаю! Цікавить ${c.year ? c.year + " " : ""}${c.title}${c.price ? ", " + price(c.price) : ""}. Чи актуально?`;
  const EQ = 8, eq = c.equipment || [];
  const links = [
    [`${CATALOG_TG}car_${c.id}`, "Каталог у Telegram"],
    c.autoria_url && [c.autoria_url, "AUTO.RIA"],
    c.damage_url && [c.damage_url, "Історія з аукціону"],
  ].filter(Boolean);
  $("#sheet-body").innerHTML = `
    <h3 id="sheet-title">${esc(c.year ? c.year + " " : "")}${esc(c.title)}</h3>
    <div class="price">${c.old_price ? `<s>${esc(price(c.old_price))}</s>` : ""}<span class="val">${esc(price(c.price))}</span></div>
    ${uah(c.price) ? `<div class="car-u">${uah(c.price)} за курсом НБУ</div>` : ""}
    <div class="specs">${specs.map(([k, v]) => `<div${k === "VIN" ? ' class="vin"' : ""}><small>${k}</small><b>${esc(v)}</b></div>`).join("")}</div>
    <div class="sheet-cta">
      <a class="btn tg" href="https://t.me/${MANAGER}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Написати менеджеру</a>
      <a class="btn ghost" href="tel:+380933306006">Подзвонити</a>
    </div>
    <div class="sheet-links">${links.map(([u, t]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`).join("")}
      ${window.TDX && TDX.shareOn() ? '<button type="button" data-share>Поділитися</button>' : ""}</div>
    ${descHtml(c.description)}
    ${eq.length ? `<h4 class="eq-h">Комплектація</h4><ul class="equip">${eq.map((x, i) => `<li${i >= EQ ? " hidden" : ""}>${esc(x)}</li>`).join("")}</ul>
      ${eq.length > EQ ? `<button class="eq-more" type="button">Показати всю комплектацію (${eq.length})</button>` : ""}` : ""}
    <div class="upsell">
      <h4>Разом із цим авто</h4>
      <button type="button" class="up" data-up="call"><b>Записатися на огляд</b><span>Покажемо авто в салоні на Чорновола, 14</span></button>
      <button type="button" class="up" data-up="finance"><b>Кредит або лізинг</b><span>Розрахуємо платіж під ваш бюджет</span></button>
      <a class="up" href="${API}/request?from=site&type=tradein" target="_blank" rel="noopener"><b>Обміняти своє авто</b><span>Trade-in: ваше авто в рахунок цього</span></a>
      <button type="button" class="up" data-up="detailing"><b>Детейлінг перед видачею</b><span>Полірування, кераміка, хімчистка</span></button>
    </div>`;
  const carName = `${c.year ? c.year + " " : ""}${c.title}`;
  $("#sheet-body").querySelector(".btn.tg").addEventListener("click", () => track(c.id, "site_write"));
  $("#sheet-body").querySelector('a[href^="tel:"]').addEventListener("click", () => track(c.id, "site_call"));
  const dm = $("#sheet-body").querySelector(".desc-more");
  if (dm) dm.onclick = () => { $("#sheet-body").querySelector(".desc").classList.remove("cut"); dm.remove(); };
  const eqm = $("#sheet-body").querySelector(".eq-more");
  if (eqm) eqm.onclick = () => { $("#sheet-body").querySelectorAll(".equip li[hidden]").forEach((li) => li.hidden = false); eqm.remove(); };
  const shb = $("#sheet-body").querySelector("[data-share]");
  if (shb) shb.onclick = () => { track(c.id, "site_share"); TDX.share(c); };
  $("#sheet-body").querySelectorAll("[data-up]").forEach((b) => b.onclick = () => {
    const k = b.dataset.up;
    if (k === "call") openLead({ direction: "sales", service: "Огляд авто", title: "Записатися на огляд", sub: carName, car: c.id });
    if (k === "finance") openLead({ direction: "finance", service: "Кредит / лізинг", title: "Кредит або лізинг", sub: carName, car: c.id });
    if (k === "detailing") openLead({ direction: "detailing", service: "Детейлінг перед видачею", title: "Детейлінг перед видачею", sub: carName, car: c.id });
  });
  $("#gal-prev").hidden = $("#gal-next").hidden = c.photos.length < 2;
  $("#sheet").hidden = false;
  document.body.style.overflow = "hidden";
  $("#sheet-close").focus();

}
function closeCar() {
  $("#sheet").hidden = true;
  document.body.style.overflow = "";
  if (lastFocus) lastFocus.focus();
}
$("#sheet-close").onclick = closeCar;
const galStep = (dir) => { if (galFlow) galFlow.go(galFlow.index + dir); };
$("#gal-prev").onclick = () => galStep(-1);
$("#gal-next").onclick = () => galStep(1);
$("#sheet").onclick = (ev) => { if (ev.target.id === "sheet") closeCar(); };
document.addEventListener("keydown", (ev) => {
  if ($("#sheet").hidden || !$("#lead").hidden) return;
  if (ev.key === "Escape") closeCar();
  if (ev.key === "ArrowLeft") galStep(-1);
  if (ev.key === "ArrowRight") galStep(1);
});


/* ---------- Заявки: послуги, передзвонити, допродаж ---------- */
const SVC_TEXT = {
  finance: "Розкажіть, яке авто розглядаєте і який бюджет на місяць — підберемо кредит, лізинг або страховку.",
  detailing: "Залиште номер — узгодимо день і час, назвемо ціну для вашого авто.",
  glass: "Залиште номер — узгодимо день і час, назвемо ціну для вашого авто.",
  coding: "Напишіть марку, модель і рік — розповімо, що можна увімкнути у вашому авто.",
  sales: "Менеджер передзвонить у робочий час і відповість на всі питання.",
};
let leadCtx = null, leadFocus = null;
function openLead(o) {
  leadCtx = o; leadFocus = document.activeElement;
  const f = $("#lead-form");
  f.reset();
  $("#lead-title").textContent = o.title || "Залиште заявку";
  $("#lead-sub").textContent = o.sub ? `${o.sub}. ${SVC_TEXT[o.direction] || ""}` : (SVC_TEXT[o.direction] || SVC_TEXT.sales);
  $("#lead-err").textContent = "";
  $("#lead-ok").hidden = true;
  f.querySelectorAll("label, fieldset, #lead-send").forEach((x) => x.hidden = false);
  $("#lead").hidden = false;
  document.body.style.overflow = "hidden";
  f.name.focus();
  try { sessionStorage.setItem("td_lead_seen", "1"); } catch (e) {}
}
function closeLead() {
  $("#lead").hidden = true;
  if ($("#sheet").hidden) document.body.style.overflow = "";
  if (leadFocus) leadFocus.focus();
}
$("#lead-close").onclick = closeLead;
$("#lead").onclick = (ev) => { if (ev.target.id === "lead") closeLead(); };
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !$("#lead").hidden) closeLead(); });
$("#lead-form").onsubmit = async (ev) => {
  ev.preventDefault();
  const f = ev.target, err = $("#lead-err"), btn = $("#lead-send");
  const name = f.name.value.trim(), phone = f.phone.value.trim();
  const how = (f.querySelector('input[name="how"]:checked') || {}).value || "Дзвінок";
  if (!name) { err.textContent = "Вкажіть ваше ім'я."; f.name.focus(); return; }
  if (phone.replace(/\D/g, "").length < 9) { err.textContent = "Вкажіть номер телефону, щоб ми могли зв'язатися."; f.phone.focus(); return; }
  if (!f.agree.checked) { err.textContent = "Підтвердьте згоду на обробку персональних даних."; f.agree.focus(); return; }
  err.textContent = ""; btn.disabled = true; btn.textContent = "Надсилаємо…";
  try {
    const r = await fetch(API + "/api/public/lead", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, comment: [`Зв'язок: ${how}`, f.comment.value.trim()].filter(Boolean).join("\n"), website: f.website.value,
        direction: leadCtx.direction, service: leadCtx.service || "", car_id: leadCtx.car || null, source: "site" }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) throw new Error(d.error || "Не вдалося надіслати заявку.");
    f.querySelectorAll("label, fieldset, #lead-send").forEach((x) => x.hidden = true);
    $("#lead-sub").textContent = ""; $("#lead-title").textContent = "";
    $("#lead-ok").hidden = false;
    try { localStorage.setItem("td_lead_sent", String(Date.now())); } catch (e) {}
  } catch (e) {
    err.textContent = (e.message || "Не вдалося надіслати заявку.") + " Або подзвоніть: +380 93 330 6006.";
  } finally { btn.disabled = false; btn.textContent = "Надіслати заявку"; }
};
document.querySelectorAll("[data-svc]").forEach((b) => b.onclick = () =>
  openLead({ direction: b.dataset.svc, service: b.dataset.name, title: b.dataset.name }));
document.querySelectorAll("[data-lead]").forEach((b) => b.onclick = () => openLead({ direction: "sales", service: "Зв'язатися з нами", title: "Зв'язатися з нами" }));
if ($("#mbar")) {  // телефон: панель «Подзвонити · Telegram · Заявка» з'являється після першого екрана
  $("#mbar-lead").onclick = () => openLead({ direction: "sales", service: "Передзвонити", title: "Залиште номер — зателефонуємо" });
  document.body.classList.add("has-mbar");
  const onBar = () => $("#mbar").classList.toggle("show", PAGE !== "home" || window.scrollY > window.innerHeight * 0.6);
  window.addEventListener("scroll", onBar, { passive: true }); onBar();
}
// Одноразове вікно «зв'яжемося»: раз за сесію, через 40 с, якщо людина ще на сайті й нічого не відкрила
setTimeout(() => {
  let seen = false;
  try { seen = sessionStorage.getItem("td_lead_seen") || (Date.now() - +(localStorage.getItem("td_lead_sent") || 0) < 7 * 864e5); } catch (e) {}
  if (seen || !$("#sheet").hidden || !$("#lead").hidden) return;
  openLead({ direction: "sales", service: "Передзвонити", title: "Не знайшли потрібне авто?",
    sub: "Залиште номер — підберемо варіант із наявності або під замовлення" });
}, 40000);

/* ---------- Фото з наявності для перших екранів і блоків сторінок відділів ---------- */
function setPickPhotos() {
  const withPh = cars.filter((c) => c.photos.length);
  if (!withPh.length) return;
  document.querySelectorAll("img[data-pick]").forEach((img) => {
    const c = withPh[(+img.dataset.pick || 0) % withPh.length];
    img.src = photo(c.photos[0]);
  });
}
function setupDepts() {
  const map = $(".routes");  // на телефоні — ближче до маршрутів, щоб підписи читались
  if (map && matchMedia("(max-width: 620px)").matches) map.setAttribute("viewBox", "140 22 820 160");
  const ba = $("#ba"), range = $("#ba-range");
  ["assets/det-clean.webp", "assets/det-film.webp"].forEach((u) => { const i = new Image(); i.src = u; });  // щоб перемикання було без мерехтіння
  document.querySelectorAll(".ba-modes button").forEach((b) => b.onclick = () => {
    document.querySelectorAll(".ba-modes button").forEach((x) => x.classList.toggle("on", x === b));
    const film = b.dataset.mode === "film";  // мийка: брудне → чисте з блиском; плівка: чисте → у плівці
    $("#ba-before").src = film ? "assets/det-clean.webp" : "assets/det-dirty.webp";
    $("#ba-after").src = film ? "assets/det-film.webp" : "assets/det-clean-shine.webp";
    $("#ba-tag-r").textContent = film ? "Після: плівка" : "Після";
  });
  if (ba) {
    const set = (v) => ba.style.setProperty("--x", v + "%");
    range.oninput = () => set(range.value);
    ba.dataset.demo = "1";
    ba.addEventListener("pointerdown", () => { ba.dataset.demo = ""; }, { once: true });
    ba.demo = () => {  // при першій появі лінія сама «проходить» по авто
      if (reduced || !ba.dataset.demo) return;
      let t0 = null;
      const step = (t) => { t0 = t0 || t; const k = Math.min((t - t0) / 1800, 1);
        const v = 50 + 35 * Math.sin(k * Math.PI * 2) * (1 - k); if (ba.dataset.demo) { set(v); range.value = v; }
        if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    };
  }
  const run = (el) => {
    el.classList.add("in");
    if (el.classList.contains("vis-import")) setTimeout(() => el.classList.add("done"), reduced ? 0 : 2100);
    if (el.classList.contains("vis-detail") && ba) ba.demo();
    if (el.classList.contains("vis-coding")) el.querySelectorAll(".toggles li").forEach((li, i) => setTimeout(() => li.classList.add("on"), reduced ? 0 : 300 + i * 260));
  };
  const vis = document.querySelectorAll(".dept-vis");
  if (!("IntersectionObserver" in window)) { vis.forEach(run); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } }), { threshold: 0.35 });
  vis.forEach((v) => io.observe(v));
}
setupDepts();

/* ---------- Нагору ---------- */
const upBtn = $("#to-top");
if (upBtn) {
  const onUp = () => upBtn.classList.toggle("show", window.scrollY > window.innerHeight * 0.9);
  window.addEventListener("scroll", onUp, { passive: true }); onUp();
  upBtn.onclick = () => window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
}

/* ---------- Шапка ---------- */
const bar = $("#top");
const onScroll = () => { const on = window.scrollY > 40; bar.classList.toggle("solid", on); document.body.classList.toggle("scrolled", on); };
window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
$("#burger").onclick = () => {
  const open = bar.classList.toggle("open");
  $("#burger").setAttribute("aria-expanded", open);
  document.body.style.overflow = open ? "hidden" : "";  // меню на весь екран — сторінка під ним не гортається
};
document.querySelectorAll(".top-nav a").forEach((a) => a.addEventListener("click", () => { bar.classList.remove("open"); $("#burger").setAttribute("aria-expanded", false); document.body.style.overflow = ""; }));

/* ---------- Старт ---------- */
loadCars().then(() => {
  const m = location.hash.match(/^#car-(\d+)$/);
  if (m) location.replace(`car.html?id=${m[1]}`);
  if (PAGE === "car") renderCarPage();
});

/* ---------- Ціна в гривнях за курсом НБУ (курс віддає бот) ---------- */
function uah(n) { return usdRate && n ? "≈ " + String(Math.round(n * usdRate / 100) * 100).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " грн" : ""; }

/* ---------- Фото плавно проявляються після завантаження ---------- */
document.addEventListener("load", (e) => { if (e.target.tagName === "IMG") e.target.classList.add("ld"); }, true);
function markLoaded(root) { (root || document).querySelectorAll("img").forEach((i) => { if (i.complete && i.naturalWidth) i.classList.add("ld"); }); }

function revealCars() { document.querySelectorAll("#cars, #prem").forEach(markLoaded); }

/* ---------- Фото віялом у картці авто ---------- */
let galFlow = null;
function makeFlow(el, photos, opt) {
  opt = opt || {};
  el.className = "gal flow";
  el.innerHTML = photos.map((p, i) => `<img class="fi" data-i="${i}" data-src="${esc(p)}" alt="${esc((opt.alt || "") + ", фото " + (i + 1))}" draggable="false">`).join("");
  const imgs = [...el.children], n = imgs.length;
  let pos = 0, idx = 0, anim = null;
  const W = () => el.clientWidth || 800;
  function layout() {
    const w = W();
    imgs.forEach((im, i) => {
      const d = i - pos, a = Math.abs(d), sg = Math.sign(d);
      if (a > 4.6) { im.style.visibility = "hidden"; return; }
      im.style.visibility = "";
      if (a < 3.6 && !im.src) im.src = im.dataset.src;
      const x = a <= 1 ? a * 0.26 : 0.26 + (a - 1) * 0.034;
      const rot = a <= 1 ? a * 50 : 50;
      const sc = a <= 1 ? 1 - a * 0.16 : 0.84 - (a - 1) * 0.05;
      im.style.transform = `translate(-50%,-50%) translateX(${(sg * x * w).toFixed(1)}px) perspective(${w * 2}px) rotateY(${(sg * rot).toFixed(1)}deg) scale(${sc.toFixed(3)})`;
      im.style.zIndex = String(200 - Math.round(a * 20));
      im.style.opacity = a > 3.6 ? String(Math.max(0, 4.6 - a)) : "";
      im.style.filter = a > 0.5 ? `brightness(${(1 - Math.min(a, 3) * 0.12).toFixed(2)})` : "";
    });
    const ni = Math.max(0, Math.min(n - 1, Math.round(pos)));
    if (ni !== idx) { idx = ni; if (opt.onChange) opt.onChange(idx); }
  }
  function go(t) {
    t = Math.max(0, Math.min(n - 1, t));
    cancelAnimationFrame(anim);
    const from = pos, start = performance.now(), dur = reduced ? 1 : 420;
    const step = (now) => {
      const k = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - k, 3);
      pos = from + (t - from) * e; layout();
      if (k < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }
  // свайп: на телефоні — дотики (надійно в Safari і в браузері Telegram), на комп'ютері — мишка
  let sx = 0, sy = 0, sp = 0, moved = 0, lastX = 0, lastT = 0, vel = 0, down = false, axis = "";
  const start = (x, y) => { down = true; moved = 0; axis = ""; sx = lastX = x; sy = y; sp = pos; lastT = performance.now(); vel = 0; cancelAnimationFrame(anim); };
  const move = (x, y, e) => {
    if (!down) return;
    const dx = x - sx, dy = y - sy;
    moved = Math.max(moved, Math.abs(dx), Math.abs(dy));
    if (!axis && moved > 6) axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    if (axis !== "x") return;
    if (e && e.cancelable) e.preventDefault();  // горизонтальний свайп — гортаємо фото, а не сторінку
    const now = performance.now(); vel = (x - lastX) / Math.max(1, now - lastT); lastX = x; lastT = now;
    pos = Math.max(-0.35, Math.min(n - 0.65, sp - dx / (W() * 0.5))); layout();
  };
  const end = (target) => {
    if (!down) return; down = false;
    if (moved < 8) { const t = target && target.closest && target.closest(".fi"); pos = sp; layout(); if (t && +t.dataset.i !== idx) go(+t.dataset.i); return; }
    if (axis !== "x") { go(Math.round(pos)); return; }
    const base = Math.round(sp);
    go(Math.max(base - 2, Math.min(base + 2, Math.round(pos - vel * 1.1))));
  };
  if (n > 1) {
    el.ontouchstart = (e) => start(e.touches[0].clientX, e.touches[0].clientY);
    el.addEventListener("touchmove", (e) => move(e.touches[0].clientX, e.touches[0].clientY, e), { passive: false });
    el.ontouchend = (e) => end(e.target);
    el.ontouchcancel = () => end(null);
    el.onmousedown = (e) => { e.preventDefault(); start(e.clientX, e.clientY); };
    window.onmousemove = (e) => move(e.clientX, e.clientY);
    window.onmouseup = (e) => end(e.target);
  }
  layout();
  return { go, get index() { return idx; } };
}
window.addEventListener("resize", () => { if (galFlow && !$("#sheet").hidden) galFlow.go(galFlow.index); });

/* ---------- Вигляд списку авто: великі фото / плиткою (на телефоні — 2 в ряд) ---------- */
(function viewToggle() {
  const box = $("#cars");
  if (!box || PAGE === "car") return;
  let v = "big";
  try { v = localStorage.getItem("td_view") || "big"; } catch (e) { /* */ }
  const t = document.createElement("div");
  t.className = "viewtoggle";
  t.innerHTML = `<span>Вигляд</span>
    <button type="button" data-v="big" aria-label="Великі фото" title="Великі фото"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="11" rx="2"/><path d="M3 19h18"/></svg></button>
    <button type="button" data-v="grid" aria-label="Плиткою" title="Плиткою"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/></svg></button>`;
  if (PAGE === "cars") {
    // каталог на комп'ютері: «Підбери / Свайп / Зберегти пошук» і «Вигляд» — в одному рядку, без зайвих відступів
    const bar = document.createElement("div"); bar.className = "cars-bar";
    const left = document.createElement("div"); left.className = "cb-left";
    ["#tdx-tools", "#tdx-saved"].forEach((id) => { const el = $(id); if (el) left.appendChild(el); });
    bar.append(left, t);
    box.parentNode.insertBefore(bar, box);
  } else if (PAGE === "home" && $("#more")) {
    // головна: «Усі авто» і «Вигляд» в одному рядку — менше розрізнених кнопок
    const act = document.createElement("div"); act.className = "stock-act";
    const more = $("#more"); more.replaceWith(act); act.append(more, t);
  } else box.parentNode.insertBefore(t, box);
  const apply = () => {
    box.classList.toggle("compact", v === "grid");
    t.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.v === v));
  };
  t.querySelectorAll("button").forEach((b) => b.onclick = () => { v = b.dataset.v; try { localStorage.setItem("td_view", v); } catch (e) { /* */ } apply(); if (PAGE === "home" && cars.length) renderCars(); });
  apply();
})();

/* ---------- Cookie: згода зберігається в браузері ---------- */
(function cookieBar() {
  const c = $("#cookie");
  if (!c) return;
  let ok = false;
  try { ok = !!localStorage.getItem("td_cookie_ok"); } catch (e) { /* */ }
  if (ok) return;
  c.hidden = false; document.body.classList.add("cookie-on");
  $("#cookie-ok").onclick = () => {
    try { localStorage.setItem("td_cookie_ok", new Date().toISOString()); } catch (e) { /* */ }
    c.hidden = true; document.body.classList.remove("cookie-on");
  };
})();

/* ---------- Форма заявки на сторінці ---------- */
document.querySelectorAll(".iform").forEach((f) => f.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const msg = f.querySelector(".iform-msg"), btn = f.querySelector("button[type=submit]");
  const say = (t, cls) => { msg.textContent = t; msg.className = "iform-msg " + (cls || ""); };
  const name = f.name.value.trim(), phone = f.phone.value.trim();
  if (!name) { say("Вкажіть ваше ім'я.", "err"); f.name.focus(); return; }
  if (phone.replace(/\D/g, "").length < 9) { say("Вкажіть номер телефону, щоб ми могли зв'язатися.", "err"); f.phone.focus(); return; }
  if (!f.agree.checked) { say("Підтвердьте згоду на обробку персональних даних.", "err"); return; }
  btn.disabled = true; btn.textContent = "Надсилаємо…";
  try {
    const r = await fetch(API + "/api/public/lead", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone, comment: f.comment ? f.comment.value.trim() : "", website: f.website.value,
        direction: f.dataset.direction || "sales", service: f.dataset.service || "", car_id: null, source: "site" }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) throw new Error(d.error || "Не вдалося надіслати заявку.");
    f.reset(); say("Дякуємо! Заявку отримали — зв'яжемося найближчим часом.", "ok");
    try { localStorage.setItem("td_lead_sent", String(Date.now())); } catch (e) { /* */ }
  } catch (e) { say((e.message || "Не вдалося надіслати заявку.") + " Або подзвоніть: +380 93 330 6006.", "err"); }
  finally { btn.disabled = false; btn.textContent = "Надіслати заявку"; }
}));

/* ---------- Графік: сьогоднішній день і «зараз відчинено» (час Києва) ---------- */
(function hoursToday() {
  const box = $("#hours");
  if (!box) return;
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Kiev" }));
  const d = now.getDay(), m = now.getHours() * 60 + now.getMinutes();
  const slot = d === 0 ? [12, 15, "0"] : d === 6 ? [11, 17, "6"] : [10, 20, "1"];
  const dt = box.querySelector(`dt[data-d="${slot[2]}"]`);
  if (dt) dt.classList.add("today");
  const open = m >= slot[0] * 60 && m < slot[1] * 60, on = $("#open-now");
  if (on) { on.className = "open-now " + (open ? "on" : "off"); on.textContent = open ? `Зараз відчинено — до ${slot[1]}:00` : "Зараз зачинено"; }
})();

/* ---------- Кодування: перемикачі вмикаються по черзі ---------- */
(function codingScreen() {
  const sc = document.querySelector(".screen");
  if (!sc) return;
  const run = () => sc.querySelectorAll(".toggles li").forEach((li, i) => setTimeout(() => li.classList.add("on"), reduced ? 0 : 300 + i * 260));
  if (!("IntersectionObserver" in window)) return run();
  const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { run(); io.disconnect(); } }, { threshold: 0.35 });
  io.observe(sc);
})();
markLoaded(); window.addEventListener("load", () => markLoaded());

/* ---------- Сторінка авто (як у jetcar): галерея з мініатюрами, ціна, характеристики, заявка, опис, додаткова інформація ---------- */
function renderCarPage() {
  const box = $("#carpage");
  const id = +new URLSearchParams(location.search).get("id");
  const c = cars.find((x) => x.id === id);
  if (!c) {
    box.innerHTML = `<div class="nf"><h1 class="ttl">Це авто вже продане або зняте з продажу</h1><p class="sub">Подивіться інші авто в наявності або залиште заявку — підберемо схоже.</p>
      <div class="hero-cta"><a class="btn" href="cars.html">Усі авто в наявності</a><button class="btn ghost" type="button" data-lead="call">Підібрати схоже</button></div></div>`;
    box.querySelector("[data-lead]").onclick = () => openLead({ direction: "sales", service: "Підбір схожого авто", title: "Підберемо схоже авто" });
    return;
  }
  window.__carId = c.id;
  track(c.id, "site_open");
  const name = `${c.year ? c.year + " " : ""}${c.title}`;
  document.title = `${name} — ${price(c.price)} | Top Dealers, Львів`;
  $("#crumb-car").textContent = c.title;
  if (c.brand) $("#crumb-car").insertAdjacentHTML("beforebegin", `<a href="cars.html?brand=${encodeURIComponent(c.brand)}">${esc(c.brand)}</a>`);
  const ph = c.photos.map(photo);
  const model = c.brand && c.title.toLowerCase().startsWith(c.brand.toLowerCase()) ? c.title.slice(c.brand.length).trim() : c.title;
  const eng = [c.volume && c.volume + " л", c.fuel].filter(Boolean).join(", ");
  const info = [["VIN", c.vin], ["Марка", c.brand], ["Модель", model], ["Рік випуску", c.year], ["Пробіг", c.mileage], ["Об'єм двигуна", c.volume && c.volume + " л"], ["Тип двигуна", c.fuel], ["Привід", c.drive], ["Походження", c.origin_label]].filter((x) => x[1]);
  const text = `Вітаю! Цікавить ${name}${c.price ? ", " + price(c.price) : ""}. Чи актуально?`;
  const links = [[`${CATALOG_TG}car_${c.id}`, "Каталог у Telegram"], c.autoria_url && [c.autoria_url, "AUTO.RIA"], c.damage_url && [c.damage_url, "Історія з аукціону"]].filter(Boolean);
  const eq = c.equipment || [];
  const big = [["Рік випуску", c.year], ["Пробіг", c.mileage], ["Двигун", low(eng)], ["Привід", low(c.drive)]].filter((x) => x[1]);
  box.innerHTML = `
  <section class="cv">
    <div class="cv-stage${c.origin === "official" ? " isoff" : ""}" id="cp-main">
      ${ph.length ? `<i class="cv-bg" id="cv-bg" style="background-image:url('${esc(ph[0])}')"></i><img id="cp-img" src="${esc(ph[0])}" alt="${esc(name)}, фото 1" fetchpriority="high">` : ""}
      ${c.origin === "official" ? '<span class="offtab">Офіційний автомобіль</span>' : ""}
      ${ph.length > 1 ? `<button class="cp-nav prev" type="button" aria-label="Попереднє фото">‹</button><button class="cp-nav next" type="button" aria-label="Наступне фото">›</button><span class="cp-count" id="cp-count">1 / ${ph.length}</span>` : ""}
      <button class="cp-full" type="button" aria-label="Відкрити фото на весь екран"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
    </div>
    ${ph.length > 1 ? `<div class="cp-thumbs" id="cp-thumbs">${ph.map((u, i) => `<button type="button" data-i="${i}"${i ? "" : ' class="on"'} aria-label="Фото ${i + 1}"><img src="${esc(u)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
  </section>
  <section class="cv-head">
    <div><h1>${esc(c.title)}</h1>
      <div class="sheet-links">${links.map(([u, t]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`).join("")}${window.TDX && TDX.shareOn() ? '<button type="button" data-share>Поділитися</button>' : ""}</div></div>
    <div class="cv-price"><div class="cp-price">${c.old_price ? `<s>${esc(price(c.old_price))}</s>` : ""}${esc(price(c.price))}</div>
      ${uah(c.price) ? `<p class="cp-uah">${uah(c.price)} за курсом НБУ</p>` : ""}</div>
    <div class="cp-cta">
      <button class="btn" type="button" id="cp-lead">Залишити заявку</button>
      <a class="cp-round" href="https://t.me/${MANAGER}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener" aria-label="Написати менеджеру в Telegram" title="Написати в Telegram"><svg><use href="#i-tg"/></svg></a>
      <a class="cp-round" href="tel:+380933306006" aria-label="Подзвонити" title="Подзвонити"><svg><use href="#i-phone"/></svg></a>
    </div>
  </section>
  <dl class="cv-big">${big.map(([k, v]) => `<div><dd>${esc(v)}</dd><dt>${k}</dt></div>`).join("")}</dl>
  ${c.description ? `<section class="cv-sec"><h2>Про авто</h2><div class="sheet-body">${descHtml(c.description)}</div></section>` : ""}
  ${eq.length ? `<section class="cv-sec"><h2>Комплектація</h2><div><ul class="cv-eq" id="cv-eq">${eq.map((x, i) => `<li${i > 11 ? " hidden" : ""}>${esc(x)}</li>`).join("")}</ul>${eq.length > 12 ? `<button class="cv-more" type="button" id="cv-more">Показати всі ${eq.length}</button>` : ""}</div></section>` : ""}
  <section class="cv-sec"><h2>Характеристики</h2><dl class="cp-info">${info.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl></section>
  <section class="cp-up">
    <h2 class="ttl">Разом із цим авто</h2>
    <div class="upsell">
      <button type="button" class="up" data-up="call"><b>Записатися на огляд</b><span>Покажемо авто в салоні на Чорновола, 14</span></button>
      <button type="button" class="up" data-up="finance"><b>Кредит або лізинг</b><span>Розрахуємо платіж під ваш бюджет</span></button>
      <a class="up" href="${API}/request?from=site&type=tradein" target="_blank" rel="noopener"><b>Обміняти своє авто</b><span>Trade-in: ваше авто в рахунок цього</span></a>
      <button type="button" class="up" data-up="detailing"><b>Детейлінг перед видачею</b><span>Полірування, кераміка, хімчистка</span></button>
    </div>
  </section>
  <section class="cp-sim" id="cp-sim"></section>`;
  // галерея
  let cur = 0;
  const img = $("#cp-img"), th = $("#cp-thumbs");
  if (window.TDX && TDX.spinBtn) TDX.spinBtn($("#cp-main"), c.spin, () => track(c.id, "site_spin"));
  const go = (i) => {
    if (!ph.length) return;
    cur = (i + ph.length) % ph.length;
    img.classList.remove("ld"); img.src = ph[cur]; $("#cv-bg").style.backgroundImage = `url('${ph[cur]}')`; img.alt = `${name}, фото ${cur + 1}`;
    if ($("#cp-count")) $("#cp-count").textContent = `${cur + 1} / ${ph.length}`;
    if (th) { th.querySelectorAll("button").forEach((b, k) => b.classList.toggle("on", k === cur)); const b = th.children[cur]; if (b) th.scrollTo({ left: b.offsetLeft - th.clientWidth / 2 + b.clientWidth / 2, behavior: reduced ? "auto" : "smooth" }); }
  };
  box.querySelectorAll(".cp-nav").forEach((b) => b.onclick = () => go(cur + (b.classList.contains("next") ? 1 : -1)));
  if (th) th.querySelectorAll("button").forEach((b) => b.onclick = () => go(+b.dataset.i));
  const main = $("#cp-main");
  let sx = null;
  main.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
  main.addEventListener("touchend", (e) => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 40) go(cur + (dx < 0 ? 1 : -1)); sx = null; });
  document.addEventListener("keydown", (e) => { if (!$("#sheet").hidden || !$("#lead").hidden) return; if (e.key === "ArrowLeft") go(cur - 1); if (e.key === "ArrowRight") go(cur + 1); });
  box.querySelector(".cp-full").onclick = () => { openSheet(c); if (galFlow) galFlow.go(cur); };
  if (img) img.onclick = () => { openSheet(c); if (galFlow) galFlow.go(cur); };
  if ($("#cv-more")) $("#cv-more").onclick = (e) => { document.querySelectorAll("#cv-eq li").forEach((x) => x.hidden = false); e.target.remove(); };
  // дії
  $("#cp-lead").onclick = () => { track(c.id, "site_lead"); openLead({ direction: "sales", service: "Заявка на авто", title: "Заявка на авто", sub: `${name}${c.price ? ", " + price(c.price) : ""}`, car: c.id }); };
  box.querySelector(".cp-round").addEventListener("click", () => track(c.id, "site_write"));
  box.querySelector('a[href^="tel:"]').addEventListener("click", () => track(c.id, "site_call"));
  const shb = box.querySelector("[data-share]");
  if (shb) shb.onclick = () => { track(c.id, "site_share"); TDX.share(c); };
  const dm = box.querySelector(".desc-more");
  if (dm) dm.onclick = () => { box.querySelector(".desc").classList.remove("cut"); dm.remove(); };
  box.querySelectorAll("[data-up]").forEach((b) => b.onclick = () => {
    const k = b.dataset.up;
    if (k === "call") openLead({ direction: "sales", service: "Огляд авто", title: "Записатися на огляд", sub: name, car: c.id });
    if (k === "finance") openLead({ direction: "finance", service: "Кредит / лізинг", title: "Кредит або лізинг", sub: name, car: c.id });
    if (k === "detailing") openLead({ direction: "detailing", service: "Детейлінг перед видачею", title: "Детейлінг перед видачею", sub: name, car: c.id });
  });
  // схожі авто: та сама марка або ціна ±30%
  const sim = cars.filter((x) => x.id !== c.id && (x.brand === c.brand || (c.price && x.price && Math.abs(x.price - c.price) / c.price < 0.3)))
    .sort((a, b) => (b.brand === c.brand) - (a.brand === c.brand) || Math.abs((a.price || 0) - (c.price || 0)) - Math.abs((b.price || 0) - (c.price || 0))).slice(0, 5);
  if (sim.length) {
    const sec = $("#cp-sim");
    sec.innerHTML = `<div class="sec-top"><h2 class="ttl">Схожі авто</h2><a class="btn sm" href="cars.html">Усі авто</a></div><div class="cars compact" id="cars"></div>`;
    listOverride = sim; renderCars(); listOverride = null;
  }
}
let listOverride = null;

/* ---------- Гарні випадні списки замість стандартних (марка, модель, двигун, привід, сортування) ---------- */
const DD_ALL = { brand: "Усі марки", model: "Усі моделі", fuel: "Будь-який двигун", drive: "Будь-який привід" };
function syncDD() { document.querySelectorAll(".dd").forEach((d) => d._sync && d._sync()); }
function enhanceSelect(sel) {
  if (sel.dataset.dd) return;
  sel.dataset.dd = "1";
  const wrap = document.createElement("div");
  wrap.className = "dd";
  sel.parentNode.insertBefore(wrap, sel);
  wrap.appendChild(sel);
  sel.tabIndex = -1; sel.setAttribute("aria-hidden", "true");
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "dd-btn";
  btn.setAttribute("aria-haspopup", "listbox"); btn.setAttribute("aria-expanded", "false");
  btn.setAttribute("aria-label", sel.getAttribute("aria-label") || "");
  btn.innerHTML = '<span class="dd-val"></span><svg viewBox="0 0 24 24" class="dd-ch"><path d="m7 10 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const menu = document.createElement("ul");
  menu.className = "dd-menu"; menu.setAttribute("role", "listbox"); menu.hidden = true;
  wrap.append(btn, menu);
  const label = (o, i) => (i === 0 && o.value === "" && DD_ALL[sel.id]) ? DD_ALL[sel.id] : o.textContent;
  const sync = () => {
    const o = sel.options[sel.selectedIndex];
    btn.querySelector(".dd-val").textContent = o ? o.textContent : "";
    btn.classList.toggle("set", !!sel.value && !(sel.id === "sort" && sel.value === "new"));  // сортування за замовчуванням — неяскраве, як інші поля
    btn.disabled = sel.disabled; wrap.classList.toggle("off", sel.disabled);
  };
  wrap._sync = sync;
  let act = -1;
  const mark = () => menu.querySelectorAll("li").forEach((li, i) => li.classList.toggle("act", i === act));
  const close = () => { menu.hidden = true; wrap.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); };
  const pick = (i) => { sel.selectedIndex = i; sel.dispatchEvent(new Event("change", { bubbles: true })); sync(); close(); btn.focus({ preventScroll: true, focusVisible: false }); };
  const open = () => {
    document.querySelectorAll(".dd.open").forEach((d) => d !== wrap && d.querySelector(".dd-btn").click());
    menu.innerHTML = [...sel.options].map((o, i) => `<li role="option" data-i="${i}" aria-selected="${i === sel.selectedIndex}"${i === sel.selectedIndex ? ' class="on"' : ""}>${esc(label(o, i))}</li>`).join("");
    menu.hidden = false; wrap.classList.add("open"); btn.setAttribute("aria-expanded", "true");
    act = sel.selectedIndex; mark();
    const on = menu.querySelector(".on"); if (on) menu.scrollTop = on.offsetTop - menu.clientHeight / 2 + on.clientHeight / 2;
    menu.querySelectorAll("li").forEach((li) => { li.onclick = () => pick(+li.dataset.i); li.onmouseenter = () => { act = +li.dataset.i; mark(); }; });
  };
  btn.onclick = () => (menu.hidden ? open() : close());
  btn.onkeydown = (e) => {
    if (menu.hidden) { if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) { e.preventDefault(); open(); } return; }
    const n = sel.options.length;
    if (e.key === "ArrowDown") { e.preventDefault(); act = Math.min(n - 1, act + 1); mark(); menu.children[act].scrollIntoView({ block: "nearest" }); }
    if (e.key === "ArrowUp") { e.preventDefault(); act = Math.max(0, act - 1); mark(); menu.children[act].scrollIntoView({ block: "nearest" }); }
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (act >= 0) pick(act); }
    if (e.key === "Escape" || e.key === "Tab") close();
  };
  document.addEventListener("click", (e) => { if (!wrap.contains(e.target)) close(); });
  new MutationObserver(sync).observe(sel, { childList: true, attributes: true, attributeFilter: ["disabled"] });
  sel.addEventListener("change", sync);
  sync();
}
document.querySelectorAll(".filters select").forEach(enhanceSelect);

/* ---------- Гортання фото прямо в картці (великі фото): свайп на телефоні, стрілки на комп'ютері ---------- */
// картка нахиляється до курсора, по кузову йде світло; на телефоні світло пробігає раз, коли авто в центрі екрана
const canTilt = matchMedia("(hover: hover) and (pointer: fine)").matches && !reduced;
const shineIO = !canTilt && !reduced && "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("glint"); shineIO.unobserve(e.target); } }), { rootMargin: "-30% 0px -30% 0px" }) : null;
function cardTilt(ph) {
  if (!ph) return;
  if (!canTilt) { if (shineIO) shineIO.observe(ph); return; }
  let raf = 0, e0;
  ph.addEventListener("pointermove", (e) => { e0 = e; if (raf) return; raf = requestAnimationFrame(() => { raf = 0; const q = ph.getBoundingClientRect(), x = (e0.clientX - q.left) / q.width - .5, y = (e0.clientY - q.top) / q.height - .5;
    ph.classList.add("live"); ph.style.cssText += `;--rx:${(-y * 7).toFixed(2)}deg;--ry:${(x * 9).toFixed(2)}deg;--px:${(-x * 2.4).toFixed(2)}%;--py:${(-y * 2).toFixed(2)}%;--sx:${((x + .5) * 100).toFixed(1)}%;--sy:${((y + .5) * 100).toFixed(1)}%`; }); });
  ph.addEventListener("pointerleave", () => { cancelAnimationFrame(raf); raf = 0; ph.classList.remove("live"); for (const k of ["--rx", "--ry", "--px", "--py"]) ph.style.removeProperty(k); });
}
function cardSwipe(card) {
  const trk = card.querySelector(".trk");
  if (!trk || trk.children.length < 2) return;
  const imgs = [...trk.children], dots = [...card.querySelectorAll(".dots i")];
  const load = (i) => { const im = imgs[i]; if (im && im.dataset.src) { im.src = im.dataset.src; im.removeAttribute("data-src"); } };
  let idx = 0;
  trk.addEventListener("scroll", () => {
    const i = Math.round(trk.scrollLeft / Math.max(1, trk.clientWidth));
    load(i + 1);
    if (i !== idx) { idx = i; dots.forEach((d, k) => d.classList.toggle("on", k === i)); }
  }, { passive: true });
  trk.addEventListener("touchstart", () => load(1), { passive: true, once: true });
  const go = (d) => { const i = Math.max(0, Math.min(imgs.length - 1, idx + d)); load(i); trk.scrollTo({ left: i * trk.clientWidth, behavior: reduced ? "auto" : "smooth" }); };
  card.querySelectorAll(".ph-nav").forEach((b) => b.onclick = (e) => { e.stopPropagation(); go(b.classList.contains("next") ? 1 : -1); });
  card.addEventListener("mouseenter", () => load(1), { once: true });
}
