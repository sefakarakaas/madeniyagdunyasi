/* Sevkiyat haritası: bilgi kartı, süre süzgeci ve 3B sürümün yüklenmesi.
   3B desteklenmezse sayfadaki düz SVG harita aynı işlevlerle çalışır. */
(function () {
  "use strict";
  var kok = document.querySelector("[data-harita]");
  if (!kok) return;
  var kutu = kok.querySelector("[data-harita-kutu]"), svg = kutu.querySelector("svg"),
    kart = kok.querySelector("[data-harita-kart]"), dugmeler = [].slice.call(kok.querySelectorAll("[data-sure-suz]")),
    ara = document.querySelector("[data-filter]"), iller = {}, harita = null, sabit = "6", secili = null, suzgec = null;
  [].forEach.call(svg.querySelectorAll("[data-plaka]"), function (a) { iller[a.dataset.plaka] = a; });
  var $ = function (s) { return kart.querySelector(s); };

  function goster(plaka) {
    if (plaka === secili) return;
    if (secili) iller[secili].classList.remove("on");
    secili = plaka;
    var a = iller[plaka], v = a.dataset;
    a.classList.add("on");
    kart.dataset.sure = v.sure;
    $("[data-k-ad]").textContent = v.ad;
    $("[data-k-sure]").textContent = v.eta;
    $("[data-k-km]").textContent = v.plaka === "6" ? "Merkez depo" : "Ankara'dan yaklaşık " + v.km + " km";
    var l = $("[data-k-link]");
    l.href = a.getAttribute("href");
    l.textContent = v.ad + " sevkiyat ayrıntıları →";
    if (harita) harita.sec(plaka);
  }
  function ustunde(plaka) { goster(plaka || sabit); }
  function sec(plaka, dokunma) {
    if (!dokunma) { location.href = iller[plaka].getAttribute("href"); return; }
    sabit = plaka;
    goster(plaka);
  }

  // düz SVG harita (3B yokken)
  var dokunma = false;
  svg.addEventListener("pointerdown", function (e) { dokunma = e.pointerType === "touch"; });
  svg.addEventListener("pointerover", function (e) {
    var a = e.target.closest("[data-plaka]");
    if (a && e.pointerType !== "touch") ustunde(a.dataset.plaka);
  });
  svg.addEventListener("pointerleave", function (e) { if (e.pointerType !== "touch") ustunde(null); });
  svg.addEventListener("click", function (e) {
    var a = e.target.closest("[data-plaka]");
    if (a && dokunma) { e.preventDefault(); sec(a.dataset.plaka, true); }
  });

  dugmeler.forEach(function (d) {
    d.disabled = false;
    d.addEventListener("click", function () {
      suzgec = suzgec === d.dataset.sureSuz ? null : d.dataset.sureSuz;
      dugmeler.forEach(function (x) { x.setAttribute("aria-pressed", String(x.dataset.sureSuz === suzgec)); });
      Object.keys(iller).forEach(function (p) { iller[p].classList.toggle("sonuk", !!suzgec && iller[p].dataset.sure !== suzgec); });
      if (harita) harita.suz(suzgec);
    });
  });

  // aşağıdaki il aramasıyla eşleşme
  if (ara) ara.addEventListener("input", function () {
    var q = ara.value.trim().toLocaleLowerCase("tr");
    var b = q.length < 2 ? [] : Object.keys(iller).filter(function (p) { return iller[p].dataset.ad.toLocaleLowerCase("tr").indexOf(q) === 0; });
    sabit = b.length ? b[0] : "6";
    goster(sabit);
  });

  goster("6");

  function webgl() {
    try { var c = document.createElement("canvas"); return !!c.getContext("webgl2"); } catch (e) { return false; }
  }
  function yukle() {
    var stil = getComputedStyle(kok), renkler = {};
    ["merkez", "yakin", "orta", "uzak"].forEach(function (k) { renkler[k] = stil.getPropertyValue("--sure-" + k).trim(); });
    Promise.all([import(kok.dataset.harita), document.fonts ? document.fonts.ready : null]).then(function (m) {
      harita = m[0].baslat({ kutu: kutu, svg: svg, renkler: renkler, onUstunde: ustunde, onSec: sec });
      kok.harita = harita;
      harita.sec(secili);
      if (suzgec) harita.suz(suzgec);
    }).catch(function () { /* düz harita kalır */ });
  }
  if (!webgl() || (navigator.connection && navigator.connection.saveData)) return;
  var g = new IntersectionObserver(function (k) { if (k[0].isIntersecting) { g.disconnect(); yukle(); } }, { rootMargin: "200px" });
  g.observe(kutu);
})();
