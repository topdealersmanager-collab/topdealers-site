/* Top Dealers — сайт. Авто беруться наживо з бота (той самий каталог, що в Telegram). */
const API = "https://worker-production-6816f790.up.railway.app";
const MANAGER = "topdealers_lviv";
const CATALOG_TG = "https://t.me/TDupload_bot?startapp=";
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const price = (n) => (n ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".") + "$" : "");
const PAGE = document.body.dataset.page || "home";
const HOME_LIMIT = 6;  // на головній — кілька свіжих авто, усі — на сторінці «Авто в наявності»

/* ---------- LED-стеля: шестикутні лампи вмикаються над авто ---------- */
function buildCeiling() {
  const svg = $("#hexes");
  const W = 1600, H = 640, R = 74, gap = 9;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  const ns = "http://www.w3.org/2000/svg";
  svg.innerHTML = `<defs><filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
    <feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>`;
  // світіння — на всю групу: на ідеально горизонтальній лінії фільтр окремого елемента не малюється
  const g = document.createElementNS(ns, "g");
  g.setAttribute("filter", "url(#glow)");
  svg.appendChild(g);
  const seen = new Set(), lines = [];
  const w = R * 1.5, h = Math.sqrt(3) * R;
  for (let c = -1; c * w < W + R; c++) {
    for (let r = -1; r * h < H + h; r++) {
      const cx = c * w, cy = r * h + (c % 2 ? h / 2 : 0);
      const pts = Array.from({ length: 6 }, (_, i) => [cx + R * Math.cos((Math.PI / 3) * i), cy + R * Math.sin((Math.PI / 3) * i)]);
      for (let i = 0; i < 6; i++) {
        const [a, b] = [pts[i], pts[(i + 1) % 6]];
        const key = [a, b].map((p) => p.map((v) => Math.round(v)).join(",")).sort().join("|");
        if (seen.has(key)) continue;
        seen.add(key);
        // лампа-трубка з невеликим проміжком біля з'єднань, як у справжній студії
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), k = gap / len;
        const l = document.createElementNS(ns, "line");
        l.setAttribute("x1", a[0] + dx * k); l.setAttribute("y1", a[1] + dy * k);
        l.setAttribute("x2", b[0] - dx * k); l.setAttribute("y2", b[1] - dy * k);
        l.setAttribute("class", "h");
        g.appendChild(l);
        lines.push({ el: l, d: Math.hypot(cx - W / 2, cy - H * 0.15) });
      }
    }
  }
  return lines;
}
function lightsOn(lines) {
  const hero = $("#hero");
  if (reduced) { lines.forEach((x) => x.el.classList.add("on")); hero.classList.add("lit"); return; }
  // вмикаються від центру до країв, кожна трубка — з коротким мерехтінням
  lines.forEach(({ el, d }) => {
    const t = 250 + d * 0.9 + Math.random() * 380;
    setTimeout(() => el.classList.add("on"), t);
    if (Math.random() < 0.35) {
      setTimeout(() => el.classList.remove("on"), t + 70);
      setTimeout(() => el.classList.add("on"), t + 150);
    }
  });
  setTimeout(() => hero.classList.add("lit"), 500);
}

/* ---------- Авто з бота ---------- */
let cars = [];
async function loadCars() {
  try {
    const r = await fetch(`${API}/api/public/cars`);
    const d = await r.json();
    cars = (d.cars || []).filter((c) => c.status !== "sold");
  } catch (e) {
    $("#cars").innerHTML = '<p class="empty">Не вдалося завантажити авто. Подивіться їх у нашому Telegram-каналі.</p>';
    return;
  }
  if (PAGE === "home") setHero(); else setupTools();
  renderCars();
}
function photo(url) { return url ? (url.startsWith("http") ? url : API + url) : ""; }
function meta(c) { return [c.mileage, c.fuel && (c.fuel + (c.volume ? " " + c.volume + " л" : "")), c.drive && c.drive + " привід"].filter(Boolean).join(", "); }

function setHero() {
  const c = cars.find((x) => x.photos.length);
  if (!c) return;
  const src = photo(c.photos[0]);
  $("#hero-img").src = src; $("#hero-reflect").src = src;
  const tag = $("#hero-tag");
  tag.innerHTML = `<b>${esc(c.year ? c.year + " " : "")}${esc(c.title)}</b>${esc(meta(c))}<strong>${esc(price(c.price))}</strong>`;
  tag.hidden = false;
  tag.onclick = (ev) => { ev.preventDefault(); openCar(c); };
}

const st = { q: "", brand: "", sort: "new" };
function setupTools() {
  const brands = [...new Set(cars.map((c) => c.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  $("#brand").innerHTML = '<option value="">Усі марки</option>' + brands.map((b) => `<option>${esc(b)}</option>`).join("");
  $("#q").oninput = () => { st.q = $("#q").value.trim().toLowerCase(); renderCars(); };
  $("#brand").onchange = () => { st.brand = $("#brand").value; renderCars(); };
  $("#sort").onchange = () => { st.sort = $("#sort").value; renderCars(); };
}
function listForPage() {
  if (PAGE === "home") return cars.slice(0, HOME_LIMIT);
  let list = cars.filter((c) => (!st.brand || c.brand === st.brand)
    && (!st.q || `${c.year || ""} ${c.title}`.toLowerCase().includes(st.q)));
  const by = { cheap: (a, b) => (a.price || 1e12) - (b.price || 1e12), expensive: (a, b) => (b.price || 0) - (a.price || 0),
    year: (a, b) => (b.year || 0) - (a.year || 0) }[st.sort];
  if (by) list = [...list].sort(by);
  return list;
}
function renderCars() {
  const list = listForPage();
  const n = cars.length;
  $("#stock-count").textContent = n
    ? (PAGE === "home" ? `Свіжі надходження. Усього в наявності — ${n} авто.` : `${n} авто в наявності. Оновлюється разом із нашим Telegram-каналом.`)
    : "Зараз усі авто розпродані — нові з'являться в Telegram-каналі першими.";
  if ($("#more")) $("#more").textContent = n ? `Усі авто в наявності (${n})` : "Усі авто в наявності";
  if (!list.length) { $("#cars").innerHTML = '<p class="empty">За цим запитом авто немає. Змініть марку або пошук.</p>'; return; }
  $("#cars").innerHTML = list.map((c) => `
    <button class="car" type="button" data-id="${c.id}">
      <div class="car-ph">${c.photos[0] ? `<img src="${esc(photo(c.photos[0]))}" alt="${esc(c.title)}" loading="lazy">` : ""}
        ${c.origin === "official" ? '<span class="car-badge official">Офіційний</span>' : ""}</div>
      <div class="car-t">${esc(c.year ? c.year + " " : "")}${esc(c.title)}</div>
      <div class="car-m">${esc(meta(c))}</div>
      <div class="car-p">${c.old_price ? `<s>${esc(price(c.old_price))}</s>` : ""}${esc(price(c.price))}</div>
    </button>`).join("");
  document.querySelectorAll(".car").forEach((b) => b.onclick = () => openCar(cars.find((c) => c.id === +b.dataset.id)));
}

/* ---------- Картка авто ---------- */
let lastFocus = null;
function openCar(c) {
  if (!c) return;
  lastFocus = document.activeElement;
  $("#gal").innerHTML = c.photos.map((p, i) => `<img src="${esc(photo(p))}" alt="${esc(c.title)}, фото ${i + 1}" loading="${i ? "lazy" : "eager"}">`).join("");
  const specs = [["Рік", c.year], ["Пробіг", c.mileage], ["Двигун", c.fuel && (c.fuel + (c.volume ? " " + c.volume + " л" : ""))], ["Привід", c.drive], ["Походження", c.origin_label], ["VIN", c.vin]]
    .filter((x) => x[1]);
  const text = `Вітаю! Цікавить ${c.year ? c.year + " " : ""}${c.title}${c.price ? ", " + price(c.price) : ""}. Чи актуально?`;
  $("#sheet-body").innerHTML = `
    <h3 id="sheet-title">${esc(c.year ? c.year + " " : "")}${esc(c.title)}</h3>
    <div class="price">${c.old_price ? `<s>${esc(price(c.old_price))}</s>` : ""}${esc(price(c.price))}</div>
    <div class="specs">${specs.map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join("")}</div>
    ${c.description ? `<p class="desc">${esc(c.description)}</p>` : ""}
    ${c.equipment.length ? `<ul class="equip">${c.equipment.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    <div class="sheet-cta">
      <a class="btn tg" href="https://t.me/${MANAGER}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Написати менеджеру</a>
      <a class="btn ghost" href="tel:+380933306006">Подзвонити</a>
      <a class="btn ghost" href="${CATALOG_TG}car_${c.id}" target="_blank" rel="noopener">Відкрити в Telegram</a>
      ${c.autoria_url ? `<a class="btn ghost" href="${esc(c.autoria_url)}" target="_blank" rel="noopener">AUTO.RIA</a>` : ""}
      ${c.damage_url ? `<a class="btn ghost" href="${esc(c.damage_url)}" target="_blank" rel="noopener">Історія з аукціону</a>` : ""}
    </div>`;
  $("#gal-prev").hidden = $("#gal-next").hidden = c.photos.length < 2;
  $("#sheet").hidden = false;
  document.body.style.overflow = "hidden";
  $("#sheet-close").focus();
  history.replaceState(null, "", `#car-${c.id}`);
}
function closeCar() {
  $("#sheet").hidden = true;
  document.body.style.overflow = "";
  history.replaceState(null, "", location.pathname);
  if (lastFocus) lastFocus.focus();
}
$("#sheet-close").onclick = closeCar;
const galStep = (dir) => { const g = $("#gal"); g.scrollBy({ left: dir * g.clientWidth, behavior: reduced ? "auto" : "smooth" }); };
$("#gal-prev").onclick = () => galStep(-1);
$("#gal-next").onclick = () => galStep(1);
$("#sheet").onclick = (ev) => { if (ev.target.id === "sheet") closeCar(); };
document.addEventListener("keydown", (ev) => {
  if ($("#sheet").hidden) return;
  if (ev.key === "Escape") closeCar();
  if (ev.key === "ArrowLeft") galStep(-1);
  if (ev.key === "ArrowRight") galStep(1);
});

/* ---------- Шапка ---------- */
const bar = $("#top");
const onScroll = () => bar.classList.toggle("solid", window.scrollY > 40);
window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
$("#burger").onclick = () => {
  const open = bar.classList.toggle("open");
  $("#burger").setAttribute("aria-expanded", open);
};
document.querySelectorAll(".top-nav a").forEach((a) => a.addEventListener("click", () => { bar.classList.remove("open"); $("#burger").setAttribute("aria-expanded", false); }));

/* ---------- Старт ---------- */
if ($("#hexes")) lightsOn(buildCeiling());
loadCars().then(() => {
  const m = location.hash.match(/^#car-(\d+)$/);
  if (m) openCar(cars.find((c) => c.id === +m[1]));
});
