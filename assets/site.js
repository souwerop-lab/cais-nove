(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const eur = (n) => "€" + Math.round(n).toLocaleString("en-US");
  const CN = window.CN || { units: [], pois: [], mort: {} };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (/[?&]static\b/.test(location.search)) document.documentElement.classList.add("static");

  /* --- шапка на главной: после героя прилипает --- */
  const topEl = $(".top");
  if (topEl && document.body.classList.contains("home")) { const f = () => topEl.classList.toggle("is-stuck", scrollY > 120); f(); addEventListener("scroll", f, { passive: true }); }

  /* --- меню --- */
  const burger = $(".burger"), drawer = $("#drawer");
  if (burger && drawer) {
    const lock = (on) => { document.documentElement.style.overflow = document.body.style.overflow = on ? "hidden" : ""; };
    const set = (o) => { drawer.classList.toggle("is-open", o); lock(o); burger.setAttribute("aria-expanded", o); burger.setAttribute("aria-label", o ? "Close menu" : "Open menu"); };
    burger.addEventListener("click", () => set(!drawer.classList.contains("is-open")));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
    document.addEventListener("click", (e) => { if (!e.target.closest(".top")) set(false); });
    drawer.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
    let sy = scrollY; addEventListener("scroll", () => { if (Math.abs(scrollY - sy) > 40) set(false); sy = scrollY; }, { passive: true });
    matchMedia("(min-width:1024px)").addEventListener("change", () => set(false));
  }

  /* --- герой --- */
  const slides = $$(".hero__slide");
  if (slides.length) {
    let i = 0, timer;
    const show = (n) => {
      slides[i].classList.remove("is-on"); i = (n + slides.length) % slides.length;
      const s = slides[i]; s.classList.add("is-on");
      const im = $("img", s); if (im) { im.style.animation = "none"; void im.offsetWidth; im.style.animation = ""; }
      $("#viewName").textContent = s.dataset.name; $("#viewN").textContent = i + 1;
    };
    const auto = () => { clearInterval(timer); if (!reduce) timer = setInterval(() => show(i + 1), 7000); };
    $("#nextView").addEventListener("click", () => { show(i + 1); auto(); });
    $("#prevView").addEventListener("click", () => { show(i - 1); auto(); });
    auto();
    document.addEventListener("visibilitychange", () => { document.hidden ? clearInterval(timer) : auto(); });
  }

  /* --- фильтры (общая логика) --- */
  const bedOk = (u, set) => !set.length || set.some((b) => (b === 3 ? u.beds >= 3 : u.beds === b));
  const byId = Object.fromEntries(CN.units.map((u) => [u.id, u]));

  /* --- выбор по фасаду на главной --- */
  const selF = $("#selFilters");
  if (selF) {
    const fac = $("#facadeHome"), pick = $("#pick"), count = $("#selCount"), out = $("#selMaxOut"), max = $("#selMax");
    const touch = matchMedia("(hover: none)").matches;
    const apply = () => {
      const beds = $$("[name=beds]:checked", selF).map((x) => +x.value);
      const floors = $$("[name=floor]:checked", selF).map((x) => +x.value);
      const mx = +max.value; out.textContent = eur(mx);
      const active = beds.length || floors.length || mx < +max.max;
      let n = 0;
      $$(".bay", fac).forEach((b) => {
        const u = byId[b.dataset.id];
        const ok = bedOk(u, beds) && (!floors.length || floors.includes(u.floor)) && u.price <= mx && u.status !== "sold";
        b.classList.toggle("is-dim", active && !ok); if (ok) n++;
      });
      count.textContent = active ? `${n} ${n === 1 ? "residence matches" : "residences match"} your filters` : `${n} residences available or reserved`;
    };
    selF.addEventListener("input", apply); selF.addEventListener("reset", () => setTimeout(apply));
    const show = (b) => {
      const u = byId[b.dataset.id];
      $$(".bay", fac).forEach((x) => x.classList.toggle("is-sel", x === b));
      const st = u.status[0].toUpperCase() + u.status.slice(1);
      pick.innerHTML = `<span class="tag tag--${u.status}">${st}</span><h3>Residence ${u.id}</h3><p class="pick__pr">${eur(u.price)}</p><dl><div><dt>Type</dt><dd>${u.label}</dd></div><div><dt>Floor</dt><dd>${u.floor}</dd></div><div><dt>Area</dt><dd>${u.area} m²</dd></div><div><dt>Price per m²</dt><dd>${eur(u.price / u.area)}</dd></div></dl><a class="btn btn--white" href="${u.status === "sold" ? "residences.html" : u.slug + ".html"}">${u.status === "sold" ? "See available residences" : "View residence"}</a>`;
    };
    $$(".bay", fac).forEach((b) => {
      b.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") show(b); }); b.addEventListener("focus", () => show(b));
      b.addEventListener("click", (e) => { if (touch) { e.preventDefault(); if (!b.classList.contains("is-sel")) show(b); } });
    });
    const first = $(".bay[data-status=available]", fac); if (first && !touch) show(first);
    apply();
  }

  /* --- каталог --- */
  const catF = $("#catFilters");
  if (catF) {
    const grid = $("#catGrid"), cards = $$(".rcard", grid), count = $("#catCount"), empty = $("#catEmpty"), sortS = $("#catSort");
    const q = new URLSearchParams(location.search);
    (q.get("beds") || "").split(",").forEach((v) => { const c = $(`[name=beds][value="${v}"]`, catF); if (c) c.checked = true; });
    const run = () => {
      const beds = $$("[name=beds]:checked", catF).map((x) => +x.value);
      const mn = +catF.min.value || 0, mx = +catF.max.value || Infinity, fl = catF.floor.value, hide = catF.hide.checked;
      let n = 0;
      cards.forEach((c) => {
        const u = byId[c.dataset.id];
        const ok = bedOk(u, beds) && u.price >= mn && u.price <= mx && (!fl || u.floor === +fl) && !(hide && u.status === "sold");
        c.hidden = !ok; if (ok) n++;
      });
      const key = sortS.value;
      const f = { floor: (a, b) => byId[a.dataset.id].floor - byId[b.dataset.id].floor || a.dataset.id.localeCompare(b.dataset.id), "price-asc": (a, b) => +a.dataset.price - +b.dataset.price, "price-desc": (a, b) => +b.dataset.price - +a.dataset.price, "area-desc": (a, b) => +b.dataset.area - +a.dataset.area }[key];
      [...cards].sort(f).forEach((c) => grid.appendChild(c));
      count.textContent = `${n} ${n === 1 ? "residence" : "residences"}`;
      empty.hidden = n > 0; grid.hidden = n === 0;
    };
    catF.addEventListener("input", run); catF.addEventListener("reset", () => setTimeout(() => { sortS.value = "floor"; run(); })); sortS.addEventListener("change", run);
    $("#catClear").addEventListener("click", () => { catF.reset(); });
    run();
  }

  /* --- страница квартиры: галерея, ипотека --- */
  $$("[data-gal]").forEach((g) => {
    const main = $(".gal__img", g);
    $$(".gal__th button", g).forEach((b) => b.addEventListener("click", () => {
      $$(".gal__th button", g).forEach((x) => x.setAttribute("aria-pressed", x === b));
      const k = b.dataset.k; main.srcset = `assets/img/${k}-672.webp 672w, assets/img/${k}-1344.webp 1344w`; main.src = `assets/img/${k}-1344.webp`;
    }));
  });
  const mort = $("[data-mort]");
  if (mort) {
    const P = +mort.dataset.price, dep = $("#mDep"), rate = $("#mRate"), yrs = $("#mYears");
    const calc = () => {
      const d = +dep.value, r = +rate.value / 1200, n = +yrs.value * 12, loan = P * (1 - d / 100);
      const pay = r ? (loan * r) / (1 - Math.pow(1 + r, -n)) : loan / n;
      $("#mDepOut").textContent = `${d}% · ${eur((P * d) / 100)}`; $("#mRateOut").textContent = (+rate.value).toFixed(1) + "%"; $("#mYearsOut").textContent = yrs.value + " years";
      $("#mPay").textContent = eur(pay); $("#mLoan").textContent = eur(loan); $("#mInt").textContent = eur(pay * n - loan);
    };
    mort.addEventListener("input", calc); mort.addEventListener("submit", (e) => e.preventDefault()); calc();
  }

  /* --- район --- */
  const places = $("#places");
  if (places) {
    const pins = $$(".map .pin"), items = $$("li", places);
    const hl = (n) => { pins.forEach((p) => p.classList.toggle("is-on", p.dataset.n === n)); items.forEach((l) => l.classList.toggle("is-on", l.dataset.n === n)); };
    items.forEach((l) => { l.addEventListener("mouseenter", () => hl(l.dataset.n)); l.addEventListener("focus", () => hl(l.dataset.n)); l.addEventListener("click", () => hl(l.dataset.n)); });
    pins.forEach((p) => { const f = () => { if (p.style.opacity === "0.25") return; hl(p.dataset.n); $(`li[data-n="${p.dataset.n}"]`, places).scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" }); }; p.addEventListener("click", f); p.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); f(); } }); });
    const chips = $$("#placeFilter .chip");
    chips.forEach((c) => c.addEventListener("click", () => {
      chips.forEach((x) => x.classList.toggle("is-on", x === c));
      items.forEach((l) => { const ok = !c.dataset.k || l.dataset.kind === c.dataset.k; l.hidden = !ok; });
      pins.forEach((p) => { const l = $(`li[data-n="${p.dataset.n}"]`, places); p.style.opacity = l.hidden ? ".25" : "1"; });
    }));
  }

  /* --- формы --- */
  const mail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const telOk = (v) => /^\+?[\d\s().-]{7,}$/.test(v) && v.replace(/\D/g, "").length >= 8;
  const setErr = (f, name, msg) => { const e = $(`[data-err="${name}"]`, f); if (e) e.textContent = msg || ""; const i = f.elements[name]; if (i && i.setAttribute) { msg ? i.setAttribute("aria-invalid", "true") : i.removeAttribute("aria-invalid"); } };
  const validate = (f, fields) => {
    let first = null;
    const bad = (n, m) => { setErr(f, n, m); if (!first) first = f.elements[n]; };
    fields.forEach((n) => {
      const v = (f.elements[n].value || "").trim();
      if (n === "name") v.length < 2 ? bad(n, "Enter your full name.") : setErr(f, n);
      if (n === "email") !v ? bad(n, "Enter your email address.") : !mail.test(v) ? bad(n, "Check the email address, for example name@example.com.") : setErr(f, n);
      if (n === "phone") !v ? bad(n, "Enter a phone number.") : !telOk(v) ? bad(n, "Use digits with the country code, for example +44 7700 900123.") : setErr(f, n);
      if (n === "msg") v.length < 5 ? bad(n, "Write a short message.") : setErr(f, n);
      if (n === "consent") f.elements[n].checked ? setErr(f, n) : bad(n, "Please tick the box to continue.");
    });
    if (first) first.focus && first.focus();
    return !first;
  };
  const cf = $("#contactForm");
  if (cf) {
    cf.addEventListener("input", () => { $("#cSent").hidden = true; });
    cf.addEventListener("submit", (e) => {
      e.preventDefault(); $("#cSent").hidden = true;
      if (!validate(cf, ["name", "email", "msg", "consent"])) return;
      const s = $("#cSent"); s.hidden = false; s.textContent = `Thank you, ${cf.name.value.replace(/[<>]/g, "").trim().split(" ")[0]}. The sales office replies within one working day. (Demo: nothing was sent.)`; cf.reset();
    });
  }

  /* --- запись на просмотр --- */
  const vf = $("#viewForm");
  if (vf) {
    let step = 1;
    const panes = $$(".vpane", vf), steps = $$(".vsteps li"), next = $("#vNext"), back = $("#vBack"), done = $("#vDone");
    const q = new URLSearchParams(location.search), pre = q.get("unit");
    if (pre) { const r = $(`[name=unit][value="${pre}"]`, vf); if (r) r.checked = true; }
    const days = $("#vDays"), times = $("#vTimes");
    const d0 = new Date(); d0.setHours(12, 0, 0, 0);
    const DN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MN = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    let k = 1, shown = 0;
    while (shown < 12) {
      const d = new Date(d0); d.setDate(d0.getDate() + k++); if (d.getDay() === 0) continue;
      const iso = d.toISOString().slice(0, 10);
      days.insertAdjacentHTML("beforeend", `<label class="vday"><input type="radio" name="date" value="${iso}" data-l="${DN[d.getDay()]} ${d.getDate()} ${MN[d.getMonth()]}"><span>${DN[d.getDay()]}<b>${d.getDate()}</b>${MN[d.getMonth()]}</span></label>`); shown++;
    }
    const slots = ["10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00"];
    const drawTimes = () => {
      const dv = (vf.elements.date.value || ""), seed = [...dv].reduce((a, c) => a + c.charCodeAt(0), 0);
      times.innerHTML = slots.map((t, i) => { const taken = (seed + i * 3) % 5 === 0; return `<label class="vday"><input type="radio" name="time" value="${t}"${taken ? " disabled" : ""}><span><b>${t}</b>${taken ? "Taken" : "Free"}</span></label>`; }).join("");
    };
    drawTimes();
    days.addEventListener("change", drawTimes);
    const label = (n) => { const r = $(`[name=${n}]:checked`, vf); return r ? (r.dataset.l || r.value) : ""; };
    const summary = () => {
      const u = byId[label("unit")]; const rows = [["Residence", u ? `${u.id}, ${u.label}, ${u.area} m², ${eur(u.price)}` : "Any available residence"], ["Type", label("kind")], ["Date", label("date")], ["Time", label("time")], ["Name", vf.name.value.trim()], ["Email", vf.email.value.trim()], ["Phone", vf.phone.value.trim()], ["Visitors", vf.visitors.value]];
      return rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b.replace(/[<>&]/g, "")}</dd></div>`).join("");
    };
    const go = (n, scroll) => {
      step = n; panes.forEach((p) => (p.hidden = +p.dataset.pane !== n));
      steps.forEach((s) => { s.classList.toggle("is-on", +s.dataset.s === n); s.classList.toggle("is-done", +s.dataset.s < n); });
      back.hidden = n === 1; next.firstChild.textContent = n === 4 ? "Send request" : "Continue";
      if (n === 4) $("#vSum").innerHTML = summary();
      if (scroll) $(".vsteps").scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    };
    const check = () => {
      if (step === 1) { const ok = !!label("unit"); setErr(vf, "unit", ok ? "" : "Choose a residence, or “Any”."); return ok; }
      if (step === 2) { const a = !!label("date"), b = !!label("time"); setErr(vf, "date", a ? "" : "Pick a day."); setErr(vf, "time", b ? "" : "Pick a time."); return a && b; }
      if (step === 3) return validate(vf, ["name", "email", "phone", "consent"]);
      return true;
    };
    next.addEventListener("click", () => {
      if (!check()) return;
      if (step < 4) return go(step + 1, true);
      $("#vRef").textContent = "CN-" + String(Date.now()).slice(-6); $("#vMail").textContent = vf.email.value.trim(); $("#vSum2").innerHTML = summary();
      vf.hidden = true; $(".vsteps").hidden = true; done.hidden = false; done.focus();
    });
    back.addEventListener("click", () => go(step - 1, true));
    $("#vEdit").addEventListener("click", () => { done.hidden = true; vf.hidden = false; $(".vsteps").hidden = false; go(1, true); });
    vf.addEventListener("submit", (e) => e.preventDefault());
    vf.addEventListener("change", (e) => { if (e.target.name === "unit") setErr(vf, "unit"); });
    go(1);
  }

  /* --- появление при прокрутке --- */
  if (!reduce && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
    $$(".why article, .steps__l li, .area__in > *").forEach((el) => { el.classList.add("reveal"); io.observe(el); });
  }
})();

document.querySelectorAll(".fade").forEach((el) => el.addEventListener("animationend", () => requestAnimationFrame(() => el.classList.add("fade-done")), { once: true }));

/* ---------- согласие на cookies и карта Google (карта грузится только после согласия) ---------- */
(function () {
  'use strict';
  var KEY = 'caisnove-consent';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var mem = null;
  function get() { try { var v = localStorage.getItem(KEY); return v ? JSON.parse(v) : mem; } catch (e) { return mem; } }
  function set(v) { mem = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* приватный режим */ } }
  var pl = $('a[href*="privacy.html"]'), base = pl ? pl.getAttribute('href').replace(/privacy\.html.*$/, '') : '';

  // баннер на каждой странице сайта
  var bar = $('[data-consent-bar]');
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'gm-bar'; bar.setAttribute('role', 'dialog'); bar.setAttribute('aria-labelledby', 'gm-bar-t'); bar.setAttribute('data-consent-bar', ''); bar.hidden = true;
    bar.innerHTML = '<p id="gm-bar-t"><strong>Cookies.</strong> The site works without them. Maps and&nbsp;other embedded content come from Google and&nbsp;set their own cookies. <a href="' + base + 'privacy.html#cookies">Details</a></p><div class="gm-bar__b"><button class="gm-b gm-b--ghost" type="button" data-consent="necessary">Necessary only</button><button class="gm-b" type="button" data-consent="all">Accept all</button></div>';
    document.body.appendChild(bar);
  }

  // «Cookie settings» в подвале: после последней ссылки на политику конфиденциальности в каждом блоке подвала
  if (!$('[data-consent-open]')) {
    var done = [];
    $$('footer a[href*="privacy.html"], .sheet__sm a[href*="privacy.html"]').forEach(function (a) {
      var host = a.closest('footer, .sheet__sm'); if (!host) return;
      var group = $$('a[href*="privacy.html"]', host), last = group[group.length - 1];
      if (a !== last || done.indexOf(host) > -1) return; done.push(host);
      var b = document.createElement('button'); b.type = 'button'; b.className = 'gm-cs'; b.setAttribute('data-consent-open', ''); b.textContent = 'Cookie settings';
      var li = a.closest('li');
      if (li) { var n = document.createElement('li'); n.appendChild(b); li.parentNode.insertBefore(n, li.nextSibling); }
      else { a.parentNode.insertBefore(b, a.nextSibling); if (a.parentNode.tagName === 'P' && /·/.test(a.parentNode.textContent)) a.parentNode.insertBefore(document.createTextNode(' · '), b); }
    });
  }

  function mapSrc(m) { return 'https://www.google.com/maps?q=' + encodeURIComponent(m.getAttribute('data-gmap-q')) + '&output=embed'; }
  function sync() {
    var c = get(), on = !!(c && c.maps);
    bar.hidden = !!c;
    $$('[data-gmap]').forEach(function (m) {
      var frame = $('[data-gmap-frame]', m), ph = $('[data-gmap-ph]', m), f = $('iframe', frame);
      if (on) {
        if (f && f.getAttribute('src') !== mapSrc(m)) { f.remove(); f = null; }
        if (!f) {
          f = document.createElement('iframe'); f.src = mapSrc(m); f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
          f.title = m.getAttribute('data-gmap-title') || 'Map'; f.allowFullscreen = true; frame.appendChild(f);
        }
      } else if (f) f.remove();
      frame.hidden = !on; ph.hidden = on;
    });
  }
  $$('[data-consent]').forEach(function (b) { b.addEventListener('click', function () { set({ maps: b.getAttribute('data-consent') === 'all' }); sync(); }); });
  $$('[data-gmap-show]').forEach(function (b) { b.addEventListener('click', function () { set({ maps: true }); sync(); }); });
  $$('[data-consent-open]').forEach(function (b) { b.addEventListener('click', function () { bar.hidden = false; var f = $('button', bar); if (f) f.focus(); }); });
  // для карт, у которых адрес меняется (список магазинов)
  window.GMap = { setQuery: function (m, q, title, href) { m.setAttribute('data-gmap-q', q); if (title) m.setAttribute('data-gmap-title', title); var a = $('[data-gmap-link]', m); if (a) a.href = href || ('https://www.google.com/maps?q=' + encodeURIComponent(q)); sync(); } };
  sync();
})();
