/* Top Dealers Detailing — логіка сайту (головна, сторінка послуги, кейс, заявка). Дані — data.js */
(() => {
const D = window.DET, API = "https://worker-production-6816f790.up.railway.app";
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const PAGE = document.body.dataset.page;
const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ico = (id) => `<svg><use href="#i-${id}"/></svg>`;
const SVC = Object.fromEntries(D.services.map((s) => [s.id, s]));
const CAT = Object.fromEntries(D.categories.map((c) => [c.id, c]));
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* */ } } };
const money = (n) => Math.round(n).toLocaleString("uk-UA").replace(/,/g, " ") + " грн";

/* ---------- Клас авто й ціни ---------- */
let cls = store.get("td_det_cls", 0);
const priceOf = (s) => {
  if (s.price) return { v: s.price, exact: true };
  const p = s.prices;
  if (!p || !p.some((x) => x)) return null;
  if (cls && p[cls - 1]) return { v: p[cls - 1], exact: true };
  return { v: Math.min(...p.filter(Boolean)), exact: false };
};
const priceText = (s) => { const p = priceOf(s); return p ? "від " + money(p.v) : "ціну назвемо після огляду"; };
const onCls = [];
function renderCls() {
  const box = $("#cls"); if (!box) return;
  box.innerHTML = D.classes.map((c) => `<button type="button" role="radio" aria-checked="${c.id === cls}" class="${c.id === cls ? "on" : ""}" data-c="${c.id}">${esc(c.name)}</button>`).join("");
  const h = $("#cls-hint"), c = D.classes.find((x) => x.id === cls);
  if (h) h.textContent = c ? c.hint : "Не знаєте клас? Оберіть найближчий — уточнимо на огляді.";
  $$("button", box).forEach((b) => b.onclick = () => { cls = +b.dataset.c === cls ? 0 : +b.dataset.c; store.set("td_det_cls", cls); renderCls(); onCls.forEach((f) => f()); });
}

/* ---------- Кошик (обрані послуги) ---------- */
let bag = store.get("td_det_bag", []).filter((x) => SVC[x] || x.startsWith("cx:"));
const bagName = (x) => x.startsWith("cx:") ? "Комплекс «" + x.slice(3) + "»" : SVC[x].name;
const toast = (t) => { const el = $("#toast"); if (!el) return; el.textContent = t; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 2200); };
function bagSync() {
  store.set("td_det_bag", bag);
  $$("[data-bag-n]").forEach((n) => { n.textContent = bag.length; n.classList.toggle("has", bag.length > 0); n.classList.remove("pop"); void n.offsetWidth; n.classList.add("pop"); setTimeout(() => n.classList.remove("pop"), 260); });
  $$("[data-svc-id]").forEach((b) => { const on = bag.includes(b.dataset.svcId); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  const add = $("#s-add"); if (add && add.dataset.id) { const on = bag.includes(add.dataset.id); add.innerHTML = on ? "У заявці " + ico("check") : "Додати в заявку " + ico("plus"); add.classList.toggle("ghost", on); }
  renderBag();
}
function toggleBag(id) {
  const i = bag.indexOf(id);
  if (i >= 0) { bag.splice(i, 1); toast("Прибрано із заявки"); } else { bag.push(id); toast("Додано в заявку · " + bag.length); }
  bagSync();
}
function renderBag() {
  const list = $("#bag-list"); if (!list) return;
  list.innerHTML = bag.map((x) => `<div class="bag-it"><div><b>${esc(bagName(x))}</b><span>${x.startsWith("cx:") ? "комплекс" : esc(priceText(SVC[x]))}</span></div><button type="button" data-rm="${esc(x)}" aria-label="Прибрати">${ico("x")}</button></div>`).join("");
  $("#bag-empty").hidden = bag.length > 0;
  $$("[data-rm]", list).forEach((b) => b.onclick = () => toggleBag(b.dataset.rm));
  const sel = $("#bag-cls");
  if (sel) { sel.innerHTML = `<option value="0">Не знаю</option>` + D.classes.map((c) => `<option value="${c.id}" ${c.id === cls ? "selected" : ""}>${esc(c.name)} — ${esc(c.hint)}</option>`).join(""); }
}
let bookNote = "";
function openBag(note) {
  bookNote = note || "";
  const dr = $("#bag"); dr.hidden = false; document.body.classList.add("lock");
  $("#bag-f").hidden = false; $("#bag-ok").hidden = true; $("#bag-err").textContent = "";
  $("#bag-title").textContent = note && note !== "Запис на огляд" ? note : "Заявка на детейлінг";
  renderBag();
  setTimeout(() => (bag.length ? $("#bag-f [name=car]") : $("#bag-f [name=phone]")).focus({ preventScroll: true }), 350);
}
function closeBag() { $("#bag").hidden = true; document.body.classList.remove("lock"); }
document.addEventListener("click", (e) => {
  const t = e.target.closest("[data-open-bag],[data-book],[data-close],[data-svc-id]");
  if (!t) return;
  if (t.hasAttribute("data-close")) { closeBag(); return; }
  if (t.hasAttribute("data-svc-id")) { e.preventDefault(); toggleBag(t.dataset.svcId); return; }
  if (t.hasAttribute("data-book")) { openBag(t.dataset.book); return; }
  openBag("");
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#bag").hidden) closeBag(); });
$("#bag-f").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target, err = $("#bag-err"), btn = $("#bag-send");
  const phone = f.phone.value.trim(), digits = phone.replace(/\D/g, "");
  err.textContent = "";
  if (digits.length < 9) { err.textContent = "Вкажіть номер телефону."; f.phone.focus(); return; }
  if (!f.agree.checked) { err.textContent = "Потрібна згода на обробку персональних даних."; return; }
  const c = D.classes.find((x) => x.id === +f.cls.value);
  const items = bag.map(bagName);
  const dirs = new Set(bag.filter((x) => SVC[x]).map((x) => SVC[x].dir));
  const direction = dirs.size === 1 && dirs.has("glass") ? "glass" : "detailing";
  const comment = ["Сайт детейлінгу" + (bookNote ? " · " + bookNote : ""), items.length ? "Послуги: " + items.join("; ") : "",
    "Клас авто: " + (c ? c.name + " (" + c.hint + ")" : "не знаю"), f.car.value.trim() ? "Авто: " + f.car.value.trim() : "",
    "Зв'язок: " + f.how.value, f.comment.value.trim()].filter(Boolean).join("\n");
  btn.disabled = true; btn.textContent = "Надсилаємо…";
  try {
    const r = await fetch(API + "/api/public/lead", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: f.name.value.trim(), phone, comment, website: f.website.value, direction,
        service: items.length ? items.slice(0, 3).join(", ") + (items.length > 3 ? " +" + (items.length - 3) : "") : (bookNote || "Детейлінг"), car_id: null, source: "site" }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || d.ok === false) throw new Error(d.error || "Не вдалося надіслати заявку.");
    f.hidden = true; $("#bag-ok").hidden = false; $("#bag-list").innerHTML = ""; $("#bag-empty").hidden = true;
    bag = []; bagSync(); $("#bag-empty").hidden = true; f.reset();
    try { localStorage.setItem("td_lead_sent", String(Date.now())); } catch (x) { /* */ }
  } catch (x) { err.textContent = (x.message || "Не вдалося надіслати заявку.") + " Або подзвоніть: " + D.phoneText + "."; }
  finally { btn.disabled = false; btn.textContent = "Надіслати заявку"; }
});

/* ---------- Шапка, меню, «нагору», мобільна панель ---------- */
const burger = $("#burger"), nav = $("#dh-nav");
burger.onclick = () => { const o = !nav.classList.contains("open"); nav.classList.toggle("open", o); burger.setAttribute("aria-expanded", o); document.body.classList.toggle("lock", o); };
$$("a", nav).forEach((a) => a.addEventListener("click", () => { nav.classList.remove("open"); burger.setAttribute("aria-expanded", false); document.body.classList.remove("lock"); }));
const kyiv = () => new Date(new Date().toLocaleString("en-US", { timeZone: "Europe/Kiev" }));
(function today() {
  const now = kyiv(), h = D.hours[now.getDay()], el = $("[data-today]");
  const m = now.getHours() + now.getMinutes() / 60, open = h && m >= h[0] && m < h[1];
  if (el && h) el.textContent = open ? `Сьогодні до ${h[1]}:00 · відчинено` : `Сьогодні ${h[0]}:00–${h[1]}:00`;
  const bk = $("#bk-hours");
  if (bk) {
    const rows = [["Пн–Пт", [1, 2, 3, 4, 5]], ["Субота", [6]], ["Неділя", [0]]];
    bk.innerHTML = rows.map(([n, ds]) => { const x = D.hours[ds[0]]; return `<span class="${ds.includes(now.getDay()) ? "today" : ""}">${n} ${x[0]}:00–${x[1]}:00</span>`; }).join("");
  }
})();
const top = $("#to-top"), mbar = $(".mbar");
const onScroll = () => { const y = window.scrollY; top.classList.toggle("show", y > 900); if (mbar) mbar.classList.toggle("show", PAGE !== "home" || y > window.innerHeight * .6); };
window.addEventListener("scroll", onScroll, { passive: true }); onScroll();
top.onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });
const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" }) : null;
const reveal = (els) => els.forEach((el) => { if (io) { el.classList.add("reveal"); io.observe(el); } });

/* ---------- Спільні шматки розмітки ---------- */
const piHTML = (s) => `<div class="pi-w"><a class="pi-n" href="service.html?s=${s.id}">${esc(s.name)}</a><button class="pi" type="button" data-svc-id="${s.id}" aria-pressed="false" aria-label="Додати в заявку: ${esc(s.name)}"><span class="pi-t"><b aria-hidden="true">${esc(s.name)}</b><span class="${priceOf(s) ? "pr" : ""}">${esc(priceText(s))}</span></span><span class="pi-a">${ico("plus")}</span></button></div>`;
const rowScroll = () => $$("[data-scroll]").forEach((b) => b.onclick = () => { const r = $("#" + b.dataset.scroll); r.scrollBy({ left: +b.dataset.dir * (r.firstElementChild.offsetWidth + 20), behavior: "smooth" }); });
const faqHTML = (arr) => arr.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("");

/* =================== ГОЛОВНА =================== */
if (PAGE === "home") {
  /* Деталі авто з контуром і підписом */
  (function parts() {
    const box = $("#hero-car"); if (!box || !D.parts) return;
    const W = 832, H = 466;
    /* плавний замкнений контур (Catmull-Rom → Безьє); sharp — прямі лінії з кутами */
    const smooth = (pts) => { const n = pts.length, P = (k) => pts[(k + n) % n], t = 6; let d = `M${P(0)}`;
      for (let k = 0; k < n; k++) { const p0 = P(k - 1), p1 = P(k), p2 = P(k + 1), p3 = P(k + 2);
        d += `C${(p1[0] + (p2[0] - p0[0]) / t).toFixed(1)},${(p1[1] + (p2[1] - p0[1]) / t).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / t).toFixed(1)},${(p2[1] - (p3[1] - p1[1]) / t).toFixed(1)} ${p2}`; }
      return d + "Z"; };
    const dOf = (p) => p.c ? `M${p.c[0] - p.c[2]},${p.c[1]}a${p.c[2]},${p.c[3]} 0 1,0 ${p.c[2] * 2},0a${p.c[2]},${p.c[3]} 0 1,0 ${-p.c[2] * 2},0Z`
      : p.sharp ? "M" + p.poly.map((x) => x.join(",")).join("L") + "Z" : smooth(p.poly);
    const paths = D.parts.map(dOf);
    box.querySelector("#spots").outerHTML = `<svg class="parts" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      <defs><mask id="p-hole"><rect width="${W}" height="${H}" fill="#fff"/><path id="p-hole-p" d="" fill="#000"/></mask>
        <linearGradient id="p-fill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient></defs>
      <rect class="p-dim" width="${W}" height="${H}" mask="url(#p-hole)"/>
      ${paths.map((d, i) => `<path class="pt" data-i="${i}" d="${d}"/>`).join("")}
      <path class="p-glow" id="p-glow" d=""/><path class="p-edge" id="p-edge" d="" pathLength="1"/>
    </svg>
      <span class="p-dot" id="p-dot"></span><span class="p-ln" id="p-ln"></span>
      <a class="p-lbl" id="p-lbl" href="#"><span class="p-ico" id="p-ico"></span><span class="p-tx"><b id="p-t"></b><span id="p-s"></span></span></a>`;
    const lbl = $("#p-lbl"), dot = $("#p-dot"), ln = $("#p-ln");
    let cur = -1, hover = false, timer;
    const show = (i) => {
      if (i === cur) return; cur = i;
      const p = D.parts[i], x = p.dot[0] / W * 100, y = p.dot[1] / H * 100, up = p.dot[1] < 205, right = x > 58;
      $$(".pt", box).forEach((el) => el.classList.toggle("on", +el.dataset.i === i));
      ["#p-hole-p", "#p-glow", "#p-edge"].forEach((s) => $(s).setAttribute("d", paths[i]));
      box.classList.remove("anim"); void box.offsetWidth; box.classList.add("anim");
      dot.style.left = ln.style.left = x + "%"; dot.style.top = y + "%";
      const g = innerWidth <= 640 ? "-26px" : "-30px";
      if (up) { ln.style.top = g; ln.style.bottom = (100 - y) + "%"; } else { ln.style.top = y + "%"; ln.style.bottom = g; }
      ln.classList.toggle("up", up);
      lbl.className = "p-lbl" + (up ? " up" : "") + (right ? " right" : "");
      lbl.style.left = x + "%";
      lbl.href = "service.html?s=" + p.svc;
      $("#p-ico").innerHTML = ico(p.ico); $("#p-t").textContent = p.t; $("#p-s").textContent = p.s;
      lbl.style.marginLeft = "0px";
      requestAnimationFrame(() => { const B = box.getBoundingClientRect(), L = lbl.getBoundingClientRect(), pad = 4;
        const vw = document.documentElement.clientWidth, lo = Math.max(B.left - 40, pad), hi = Math.min(B.right + 40, vw - pad);
        if (L.right > hi) lbl.style.marginLeft = (hi - L.right) + "px"; else if (L.left < lo) lbl.style.marginLeft = (lo - L.left) + "px"; });
    };
    const next = () => show((cur + 1) % D.parts.length);
    const loop = () => { clearInterval(timer); timer = setInterval(() => { if (!hover && !document.hidden) next(); }, 3400); };
    $$(".pt", box).forEach((el) => {
      const i = +el.dataset.i;
      el.addEventListener("mouseenter", () => { hover = true; show(i); });
      el.addEventListener("click", () => {
        if (matchMedia("(hover: none)").matches && cur !== i) { show(i); loop(); return; }
        location.href = "service.html?s=" + D.parts[i].svc;
      });
    });
    box.querySelector(".parts").addEventListener("mouseleave", () => { hover = false; loop(); });
    box.addEventListener("mouseenter", () => box.classList.add("hov")); box.addEventListener("mouseleave", () => box.classList.remove("hov"));
    lbl.addEventListener("mouseenter", () => hover = true); lbl.addEventListener("mouseleave", () => { hover = false; });
    setTimeout(() => { show(0); loop(); }, 900);
  })();

  /* Вкладки під першим екраном: прилипають і підсвічують розділ */
  (function tabs() {
    const t = $("#tabs"), hero = $(".hero"); if (!t) return;
    const links = $$("a", t), secs = links.map((a) => $(a.getAttribute("href"))).filter(Boolean);
    const hH = () => $("#dh").offsetHeight;
    const on = () => {
      const fixed = hero.getBoundingClientRect().bottom - t.offsetHeight < hH();
      if (fixed !== t.classList.contains("fixed")) { hero.style.paddingBottom = fixed ? t.offsetHeight + "px" : ""; t.classList.toggle("fixed", fixed); }
      const y = hH() + t.offsetHeight + 40; let act = null;
      secs.forEach((s) => { if (s.getBoundingClientRect().top <= y) act = s.id; });
      links.forEach((a) => { const o = a.getAttribute("href") === "#" + act; if (o !== a.classList.contains("on")) { a.classList.toggle("on", o); if (o) a.scrollIntoView({ block: "nearest", inline: "center" }); } });
    };
    window.addEventListener("scroll", on, { passive: true }); on();
  })();

  /* До / після */
  (function ba() {
    const box = $("#ba"), r = $("#ba-range"); if (!box) return;
    const set = (v) => box.style.setProperty("--p", v + "%");
    r.addEventListener("input", () => { box.classList.remove("hint"); set(r.value); });
    const modes = { clean: ["../assets/det-dirty.webp", "../assets/det-clean-shine.webp", "Той самий Volkswagen Touareg до мийки", "Volkswagen Touareg після мийки й детейлінгу"],
      film: ["../assets/det-clean.webp", "../assets/det-film.webp", "Volkswagen Touareg до поклейки плівки", "Volkswagen Touareg у світло-помаранчевій плівці"] };
    $$(".ba-modes button").forEach((b) => b.onclick = () => {
      $$(".ba-modes button").forEach((x) => x.classList.toggle("on", x === b));
      const m = modes[b.dataset.mode]; $("#ba-before").src = m[0]; $("#ba-after").src = m[1]; $("#ba-before").alt = m[2]; $("#ba-after").alt = m[3];
    });
    if (io) { const o = new IntersectionObserver((es) => { if (es[0].isIntersecting) { o.disconnect(); box.classList.add("hint"); set(28); setTimeout(() => set(72), 1200); setTimeout(() => { set(50); r.value = 50; }, 2400); setTimeout(() => box.classList.remove("hint"), 3700); } }, { threshold: .5 }); o.observe(box); }
  })();

  /* Наші роботи */
  (function works() {
    const row = $("#works-row"); if (!row) return;
    row.innerHTML = D.works.map((w) => { const href = w.sections ? "case.html?w=" + encodeURIComponent(w.id) : w.svc ? "service.html?s=" + w.svc : "#prices";
      return `<a class="wc" href="${href}"><span class="wc-img"><img src="${esc(w.img)}" alt="${esc(w.title)}" loading="lazy"></span><span class="wc-b"><b>${esc(w.title)}</b><span>${esc(w.text)}</span><span class="wc-l">${w.sections ? "Відкрити кейс" : "Докладніше"} ${ico("arrow")}</span></span></a>`; }).join("");
    const cnt = $("#works-count"), upd = () => { const w = row.firstElementChild.offsetWidth + 20; cnt.textContent = Math.min(D.works.length, Math.round(row.scrollLeft / w) + 1) + " / " + D.works.length; };
    row.addEventListener("scroll", upd, { passive: true }); upd();
  })();

  /* Прайс */
  let catF = "all", q = "";
  const chips = $("#chips");
  chips.innerHTML = `<button type="button" class="on" data-c="all">Усі послуги</button>` + D.categories.map((c) => `<button type="button" data-c="${c.id}">${esc(c.name)}</button>`).join("");
  $$("button", chips).forEach((b) => b.onclick = () => { catF = b.dataset.c; $$("button", chips).forEach((x) => x.classList.toggle("on", x === b)); renderPrices(); });
  $("#psearch").addEventListener("input", (e) => { q = e.target.value.trim().toLowerCase(); renderPrices(); });
  function renderPrices() {
    const box = $("#plist");
    const html = D.categories.filter((c) => catF === "all" || c.id === catF).map((c) => {
      const items = D.services.filter((s) => s.cat === c.id && (!q || s.name.toLowerCase().includes(q)));
      return items.length ? `<div class="pcat"><h3>${esc(c.name)}</h3><div class="pgrid">${items.map(piHTML).join("")}</div></div>` : "";
    }).join("");
    box.innerHTML = html || `<p class="pempty">Нічого не знайшли. Залиште заявку — підкажемо.</p>`;
    bagSync();
  }
  onCls.push(renderPrices); renderCls(); renderPrices();

  /* Категорії-каруселі */
  $("#cat-row").innerHTML = D.categories.map((c) => `<button class="cc" type="button" data-cat="${c.id}"><span class="cc-img"><img src="${esc(c.img)}" alt="${esc(c.name)}" loading="lazy"></span><span class="cc-b"><b>${esc(c.name)}</b><span>${esc(c.text)}</span><span class="cc-l">Дивитися послуги ${ico("arrow")}</span></span></button>`).join("");
  $$("#cat-row .cc").forEach((b) => b.onclick = () => { $(`#chips [data-c="${b.dataset.cat}"]`).click(); $("#prices").scrollIntoView({ behavior: "smooth" }); });

  /* Комплекси */
  $("#cx").innerHTML = D.complexes.map((x, i) => `<div class="cxc${x.top ? " top" : ""}"><span class="cx-k">0${i + 1} / комплекс${x.top ? " · популярний" : ""}</span><h3>${esc(x.name)}</h3><span class="cx-p">${x.price ? "від " + money(x.price) : "ціна — після огляду"}</span><ul class="cx-l">${x.items.map((t) => `<li>${ico("check")}${esc(t)}</li>`).join("")}</ul><button class="btn${x.top ? "" : " ghost"}" type="button" data-svc-id="cx:${esc(x.name)}">Вибрати комплекс ${ico("arrow")}</button></div>`).join("");

  rowScroll();
  reveal($$("main > .sec"));
}

/* =================== СТОРІНКА ПОСЛУГИ =================== */
if (PAGE === "service") {
  const id = new URLSearchParams(location.search).get("s");
  const s = SVC[id] || D.services[0], c = CAT[s.cat];
  document.title = s.name + " — Top Dealers Detailing, Львів";
  $("#s-cat-link").textContent = c.name; $("#s-cat-link").href = "./#prices";
  $("#s-title").textContent = s.name; $("#s-text").textContent = s.text || c.text;
  $("#s-time").textContent = s.time || c.time || "узгоджуємо на огляді";
  const img = (s.photos && s.photos[0] && s.photos[0][0]) || s.img || c.img;
  $("#s-img").src = img; $("#s-img").alt = s.name;
  $("#s-3d").hidden = s.id !== "wrap-color";
  const add = $("#s-add"); add.dataset.id = s.id; add.onclick = () => toggleBag(s.id);
  const upd = () => { $("#s-price").textContent = priceText(s); };
  onCls.push(upd); renderCls(); upd();
  if (s.photos && s.photos.length) {
    $("#s-gal-sec").hidden = false;
    $("#s-gal").innerHTML = s.photos.map(([src, cap], i) => `<figure class="gi"><img src="${esc(src)}" alt="${esc(cap || s.name)}" loading="lazy"><figcaption><i>0${i + 1}</i>${esc(cap || "")}</figcaption></figure>`).join("");
  }
  $("#s-steps").innerHTML = (s.steps || c.steps).map(([t, p], i) => `<li class="${i === 3 ? "last" : ""}"><span class="st-n">0${i + 1}</span><b>${esc(t)}</b><p>${esc(p)}</p></li>`).join("");
  const fq = s.faq || c.faq || [];
  if (fq.length) $("#s-faq").innerHTML = faqHTML(fq); else $("#s-faq-sec").hidden = true;
  const others = D.services.filter((x) => x.cat === s.cat && x.id !== s.id).slice(0, 6);
  $("#s-other").innerHTML = others.map(piHTML).join("");
  $$("[data-book]").forEach((b) => { if (b.dataset.book === "Запис на огляд") b.dataset.book = "Запис: " + s.name; });
  onCls.push(() => { $("#s-other").innerHTML = others.map(piHTML).join(""); bagSync(); });
  reveal($$("main > .sec"));
}

/* =================== КЕЙС =================== */
if (PAGE === "case") {
  const wid = new URLSearchParams(location.search).get("w");
  const w = D.works.find((x) => x.id === wid && x.sections);
  if (!w) { location.replace("./#works"); return; }
  document.title = w.title + " — Top Dealers Detailing";
  $("#c-crumb").textContent = w.title; $("#c-title").textContent = w.title; $("#c-text").textContent = w.text || "";
  $("#c-date").textContent = "Top Dealers Detailing" + (w.date ? " · " + w.date : "");
  $("#c-img").src = w.img; $("#c-img").alt = w.title;
  $("#c-body").innerHTML = w.sections.map((x) => `<section class="c-sec"><h2>${esc(x.h)}</h2>${x.p ? `<p>${esc(x.p)}</p>` : ""}${x.photos ? `<div class="c-ph">${x.photos.map(([src, cap]) => `<figure><img src="${esc(src)}" alt="${esc(cap || w.title)}" loading="lazy">${cap ? `<figcaption>${esc(cap)}</figcaption>` : ""}</figure>`).join("")}</div>` : ""}</section>`).join("");
  const ids = (w.svcs || [w.svc]).filter((x) => SVC[x]);
  if (ids.length) $("#c-svcs").innerHTML = ids.map((x) => piHTML(SVC[x])).join(""); else $("#c-svc").hidden = true;
}

bagSync();
})();
