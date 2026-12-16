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
    const r = await fetch(`${API}/api/public/cars`);
    const d = await r.json();
    cars = (d.cars || []).filter((c) => c.status !== "sold");
    const w = $("#why-sold");
    if (w && d.sold_total) w.textContent = String(d.sold_total).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    usdRate = d.usd_rate || null;
    setupExtras(d);
  } catch (e) {
    if ($("#cars")) $("#cars").innerHTML = '<p class="empty">Не вдалося завантажити авто. Подивіться їх у нашому Telegram-каналі.</p>';
    return;
  }
  if (PAGE === "home") { setHero(); renderBrands(); }
  if (PAGE === "cars") setupTools();
  setPickPhotos();
  if ($("#cars")) renderCars();
}
function photo(url) { return url ? (url.startsWith("http") ? url : API + url) : ""; }
function meta(c) { return [c.mileage, c.fuel && (c.fuel + (c.volume ? " " + c.volume + " л" : "")), c.drive && c.drive + " привід"].filter(Boolean).join(", "); }

/* ---------- Перший екран: відео салону (assets/hero.mp4, коли буде) або живі фото авто з наявності ---------- */
function setHero() {
  const bg = $("#hero-bg"), dots = $("#hero-dots");
  if (!bg) return;
  const list = cars.filter((c) => c.photos.length).slice(0, 5).map((c) => photo(c.photos[0]));
  if (!list.length) return;
  bg.innerHTML = list.map((u) => `<div class="sl" style="background-image:url('${esc(u)}')"></div>`).join("");
  const sl = [...bg.children];
  if (dots && list.length > 1) dots.innerHTML = list.map(() => "<i></i>").join("");
  let i = -1;
  const show = () => {
    i = (i + 1) % sl.length;
    sl.forEach((x, k) => x.classList.toggle("on", k === i));
    if (dots) [...dots.children].forEach((x, k) => { x.classList.remove("on"); if (k === i) { void x.offsetWidth; x.classList.add("on"); } });
  };
  const first = new Image();
  first.onload = first.onerror = () => { show(); if (sl.length > 1 && !reduced) setInterval(show, 6000); };
  first.src = list[0];
}
function setHeroVideo() {
  const v = $("#hero-video");
  if (!v || reduced) return;
  v.addEventListener("canplay", () => { v.classList.add("on"); const d = $("#hero-dots"); if (d) d.hidden = true; v.play().catch(() => {}); }, { once: true });
  v.addEventListener("error", () => v.remove(), { once: true });
  v.src = "assets/hero.mp4";
  v.load();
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

const st = { q: "", brand: "", sort: "new", pmin: 0, pmax: 0, ymin: 0, ymax: 0 };
function setupTools() {
  const brands = [...new Set(cars.map((c) => c.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  $("#brand").innerHTML = '<option value="">Усі марки</option>' + brands.map((b) => `<option>${esc(b)}</option>`).join("");
  const want = new URLSearchParams(location.search).get("brand");
  if (want && brands.includes(want)) { st.brand = want; $("#brand").value = want; }
  const ps = cars.map((c) => c.price).filter(Boolean), ys = cars.map((c) => c.year).filter(Boolean);
  const ph = { pmin: ps.length ? Math.min(...ps) : "", pmax: ps.length ? Math.max(...ps) : "", ymin: ys.length ? Math.min(...ys) : "", ymax: ys.length ? Math.max(...ys) : "" };
  Object.keys(ph).forEach((k) => { const el = $("#" + k); if (el) { el.placeholder = ph[k]; el.oninput = () => { st[k] = +el.value.replace(/\D/g, "") || 0; renderCars(); }; } });
  $("#q").oninput = () => { st.q = $("#q").value.trim().toLowerCase(); renderCars(); };
  $("#brand").onchange = () => { st.brand = $("#brand").value; renderCars(); };
  $("#sort").onchange = () => { st.sort = $("#sort").value; renderCars(); };
  const rs = $("#f-reset");
  if (rs) rs.onclick = () => {
    Object.assign(st, { q: "", brand: "", sort: "new", pmin: 0, pmax: 0, ymin: 0, ymax: 0 });
    document.querySelectorAll(".filters input").forEach((x) => x.value = "");
    $("#brand").value = ""; $("#sort").value = "new";
    history.replaceState(null, "", location.pathname); renderCars();
  };
  const sh = $("#f-show");
  if (sh) sh.onclick = () => $("#cars").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
}
function listForPage() {
  if (PAGE === "home") return cars.slice(0, homeLimit());
  let list = cars.filter((c) => (!st.brand || c.brand === st.brand)
    && (!st.q || `${c.year || ""} ${c.title}`.toLowerCase().includes(st.q))
    && (!st.pmin || (c.price || 0) >= st.pmin) && (!st.pmax || (c.price && c.price <= st.pmax))
    && (!st.ymin || (c.year || 0) >= st.ymin) && (!st.ymax || (c.year && c.year <= st.ymax)));
  const by = { cheap: (a, b) => (a.price || 1e12) - (b.price || 1e12), expensive: (a, b) => (b.price || 0) - (a.price || 0),
    year: (a, b) => (b.year || 0) - (a.year || 0) }[st.sort];
  if (by) list = [...list].sort(by);
  return list;
}
function chips(c) {
  const eng = [c.volume && c.volume + " л", c.fuel].filter(Boolean).join(", ");
  return [["i-engine", eng], ["i-gauge", c.mileage], ["i-cal", c.year && c.year + " р."], ["i-drive", c.drive]]
    .filter((x) => x[1]).slice(0, 4).map(([i, v]) => `<span><i><svg><use href="#${i}"/></svg></i><em>${esc(v)}</em></span>`).join("");
}
function renderCars() {
  const list = listForPage();
  const n = cars.length;
  $("#stock-count").textContent = n
    ? (PAGE === "home" ? `Свіжі надходження. Усього в наявності — ${n} авто.` : `${n} авто в наявності · показано ${list.length}. Оновлюється разом із нашим Telegram-каналом.`)
    : "Зараз усі авто розпродані — нові з'являться в Telegram-каналі першими.";
  if ($("#more")) $("#more").textContent = n ? `Усі авто (${n})` : "Усі авто";
  if ($("#f-show")) $("#f-show").textContent = `Показати ${list.length} ${plural(list.length, "пропозицію", "пропозиції", "пропозицій")}`;
  if (!list.length) { $("#cars").innerHTML = '<p class="empty">За цим запитом авто немає. Змініть фільтри або натисніть «Скинути».</p>'; return; }
  $("#cars").innerHTML = list.map((c) => `
    <article class="car${c.origin === "official" ? " isoff" : ""}" tabindex="0" role="button" aria-label="${esc((c.year ? c.year + " " : "") + c.title)}" data-id="${c.id}">
      <div class="car-ph">${c.photos[0] ? `<img src="${esc(photo(c.photos[0]))}" alt="${esc(c.title)}" loading="lazy">` : ""}
        ${c.origin === "official" ? '<span class="offtab">Офіційний автомобіль</span>' : ""}</div>
      <h3 class="car-t">${esc(c.title)}</h3>
      <div class="car-p">${c.old_price ? `<s>${esc(price(c.old_price))}</s>` : ""}<span class="val">${esc(price(c.price))}</span></div>
      ${uah(c.price) ? `<div class="car-u">${uah(c.price)}</div>` : ""}
      <div class="chipsx">${chips(c)}</div>
      <button class="car-req" type="button">Залишити заявку</button>
    </article>`).join("");
  revealCars();
  document.querySelectorAll(".car").forEach((b) => {
    const c = cars.find((x) => x.id === +b.dataset.id);
    b.onclick = () => openCar(c);
    b.onkeydown = (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === b) { e.preventDefault(); openCar(c); } };
    b.querySelector(".car-req").onclick = (e) => {
      e.stopPropagation(); track(c.id, "site_lead");
      openLead({ direction: "sales", service: "Заявка на авто", title: "Заявка на авто", sub: `${c.year ? c.year + " " : ""}${c.title}${c.price ? ", " + price(c.price) : ""}`, car: c.id });
    };
    if (window.TDX) TDX.glow(b.querySelector(".car-ph"), c);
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
    ${window.TDX ? TDX.forecastHtml(c) : ""}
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
  history.replaceState(null, "", `#car-${c.id}`);
}
function closeCar() {
  $("#sheet").hidden = true;
  document.body.style.overflow = "";
  history.replaceState(null, "", location.pathname);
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
if (PAGE === "home") setHeroVideo();
loadCars().then(() => {
  const m = location.hash.match(/^#car-(\d+)$/);
  if (m) openCar(cars.find((c) => c.id === +m[1]));
});

/* ---------- Ціна в гривнях за курсом НБУ (курс віддає бот) ---------- */
function uah(n) { return usdRate && n ? "≈ " + String(Math.round(n * usdRate / 100) * 100).replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " грн" : ""; }

/* ---------- Фото плавно проявляються після завантаження ---------- */
document.addEventListener("load", (e) => { if (e.target.tagName === "IMG") e.target.classList.add("ld"); }, true);
function markLoaded(root) { (root || document).querySelectorAll("img").forEach((i) => { if (i.complete && i.naturalWidth) i.classList.add("ld"); }); }

/* ---------- Авто з'являються по черзі, коли доходиш до них ---------- */
function revealCars() {
  markLoaded($("#cars"));
  const items = [...document.querySelectorAll("#cars .car")];
  if (!("IntersectionObserver" in window) || reduced) { items.forEach((x) => x.classList.add("in")); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const k = items.indexOf(e.target) % 4;
    setTimeout(() => e.target.classList.add("in"), k * 90);
    io.unobserve(e.target);
  }), { threshold: 0.12 });
  items.forEach((x) => io.observe(x));
}
(function revealSections() {
  const els = document.querySelectorAll("main .ttl, .brands, .why, .svc, .steps, .markets, .split-ph, .vis-detail, .trust, .faq, .contacts, .filters, .opts, .screen, .fees, .reqs, .iform");
  if (!("IntersectionObserver" in window) || reduced) return;
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.15 });
  els.forEach((x) => { x.classList.add("rv"); io.observe(x); });
})();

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
  if (!box) return;
  let v = "big";
  try { v = localStorage.getItem("td_view") || "big"; } catch (e) { /* */ }
  const t = document.createElement("div");
  t.className = "viewtoggle";
  t.innerHTML = `<span>Вигляд</span>
    <button type="button" data-v="big" aria-label="Великі фото" title="Великі фото"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="11" rx="2"/><path d="M3 19h18"/></svg></button>
    <button type="button" data-v="grid" aria-label="Плиткою" title="Плиткою"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/></svg></button>`;
  box.parentNode.insertBefore(t, box);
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
