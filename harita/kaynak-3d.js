/* 3B Türkiye haritası. Derleme: harita/OKUBENI.md. İl sınırları sayfadaki SVG'den okunur. */
import {
  AmbientLight, CanvasTexture, Color, DirectionalLight, DoubleSide, ExtrudeGeometry, Group,
  HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFSoftShadowMap,
  PerspectiveCamera, PlaneGeometry, QuadraticBezierCurve3, Raycaster, RingGeometry, Scene, Shape, SphereGeometry,
  SRGBColorSpace, TubeGeometry, Vector2, Vector3, WebGLRenderer
} from "three";

const YUKSEKLIK = { merkez: 27, yakin: 19, orta: 13, uzak: 8 };
const KX = 525.5, KY = 365.5; // harita ortası (SVG birimi)
const yumusak = (t) => 1 - Math.pow(1 - t, 3);

export function baslat({ kutu, svg, renkler, onUstunde, onSec }) {
  const azHareket = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const buyuk = kutu.clientWidth >= 700;
  renderer.shadowMap.enabled = buyuk;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const tuval = renderer.domElement;
  tuval.className = "harita-tuval";
  tuval.setAttribute("aria-hidden", "true");

  const sahne = new Scene(), dunya = new Group(), kamera = new PerspectiveCamera(30, 1, 10, 6000);
  sahne.add(dunya);
  sahne.add(new AmbientLight(0xffffff, 0.55), new HemisphereLight(0xffffff, 0x2a3444, 1.1));
  const gunes = new DirectionalLight(0xffffff, 2.1);
  gunes.position.set(-380, 620, -260);
  gunes.castShadow = buyuk;
  gunes.shadow.mapSize.set(2048, 2048);
  Object.assign(gunes.shadow.camera, { left: -620, right: 620, top: 420, bottom: -420, near: 50, far: 1700 });
  gunes.shadow.bias = -0.0008;
  gunes.shadow.normalBias = 1.2;
  sahne.add(gunes);

  // --- iller
  const iller = new Map(), kaplar = [];
  svg.querySelectorAll("[data-plaka]").forEach((a) => {
    const v = a.dataset, h = YUKSEKLIK[v.sure];
    const sekiller = a.querySelector("path").getAttribute("d").split("M").filter(Boolean).map((p) =>
      new Shape(p.replace("Z", "").split("L").map((n) => { const [x, y] = n.split(" "); return new Vector2(x - KX, KY - y); })));
    const geo = new ExtrudeGeometry(sekiller, { depth: h, bevelEnabled: true, bevelThickness: 1, bevelSize: 0.5, bevelOffset: -0.7, bevelSegments: 1 });
    geo.rotateX(-Math.PI / 2);
    const renk = new Color(renkler[v.sure]);
    const ust = new MeshStandardMaterial({ color: renk, roughness: 0.62, metalness: 0.05 });
    const yan = new MeshStandardMaterial({ color: renk.clone().multiplyScalar(0.5), roughness: 0.8 });
    const kati = new Mesh(geo, [ust, yan]);
    kati.castShadow = kati.receiveShadow = buyuk;
    const grup = new Group();
    grup.add(kati);
    dunya.add(grup);
    const il = {
      plaka: v.plaka, ad: v.ad, sure: v.sure, km: +v.km, h, grup, kati, ust, yan, renk,
      x: v.mx - KX, z: v.my - KY, kalk: 0, hedefKalk: 0, sol: 1, hedefSol: 1, etiket: null
    };
    kati.userData.il = il;
    iller.set(v.plaka, il);
    kaplar.push(kati);
    if (buyuk || v.plaka === "6") etiketEkle(il, +v.r);
  });
  const ankara = iller.get("6");
  const enUzak = Math.max(...[...iller.values()].map((i) => i.km));

  function etiketEkle(il, r) {
    const c = document.createElement("canvas"), g = c.getContext("2d"), yazi = "700 44px Inter, system-ui, sans-serif";
    g.font = yazi;
    c.width = Math.ceil(g.measureText(il.ad).width) + 16;
    c.height = 60;
    g.font = yazi;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#11161d";
    g.fillText(il.ad, c.width / 2, 32);
    const doku = new CanvasTexture(c);
    doku.colorSpace = SRGBColorSpace;
    doku.anisotropy = 8;
    let y = Math.min(il.plaka === "6" ? 17 : 13.5, r * 1.15);
    y = Math.max(6.5, Math.min(y, (r * 3.5 * c.height) / c.width));
    const m = new Mesh(new PlaneGeometry((y * c.width) / c.height, y), new MeshBasicMaterial({ map: doku, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(il.x, il.h + 1.6, il.z);
    m.renderOrder = 2;
    il.etiket = m;
    il.grup.add(m);
  }

  // --- Ankara'dan yayılan halkalar
  const halkalar = [0, 1].map((i) => {
    const m = new Mesh(new RingGeometry(0.93, 1, 64), new MeshBasicMaterial({ color: 0xffffff, transparent: true, side: DoubleSide, depthTest: false, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(ankara.x, ankara.h + 2.5, ankara.z);
    m.renderOrder = 3;
    m.userData.faz = i / 2;
    dunya.add(m);
    return m;
  });

  // --- sevkiyat hattı
  const hatMat = new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 });
  const yuk = new Mesh(new SphereGeometry(4.6, 20, 14), new MeshBasicMaterial({ color: 0xffffff }));
  yuk.visible = false;
  dunya.add(yuk);
  let hat = null, egri = null, hatT = 0;
  function hatKur(il) {
    if (hat) { dunya.remove(hat); hat.geometry.dispose(); hat = egri = null; }
    yuk.visible = false;
    if (!il || il === ankara) return;
    const a = new Vector3(ankara.x, ankara.h + 2, ankara.z), b = new Vector3(il.x, il.h + 15, il.z);
    const uz = a.distanceTo(b), o = a.clone().lerp(b, 0.5);
    o.y = 45 + uz * 0.42;
    egri = new QuadraticBezierCurve3(a, o, b);
    hat = new Mesh(new TubeGeometry(egri, 64, 1.5, 8), hatMat);
    dunya.add(hat);
    hatT = azHareket ? 1 : 0;
    hat.geometry.setDrawRange(0, azHareket ? Infinity : 0);
  }

  // --- durum
  let secili = null, suzgec = null, girisT = azHareket ? 99 : 0, uyanik = 0, gorunur = true, kare = 0, son = 0;
  const egim = { x: 0, y: 0, hx: 0, hy: 0 };
  function hedefler() {
    iller.forEach((il) => {
      il.hedefKalk = il !== secili ? 0 : il === ankara ? 3 : 13;
      il.hedefSol = suzgec && il.sure !== suzgec && il !== secili ? 0.22 : 1;
    });
    uyandir();
  }
  function sec(plaka) {
    const il = plaka ? iller.get(String(plaka)) : null;
    if (il === secili) return;
    secili = il;
    hatKur(il);
    hedefler();
  }
  const koyu = new Color("#1c2430"), beyaz = new Color("#ffffff"), gecici = new Color();

  function ciz(simdi) {
    kare = 0;
    if (!gorunur) return;
    const dt = Math.min(0.05, (simdi - son) / 1000 || 0.016);
    son = simdi;
    const k = azHareket ? 1 : 1 - Math.exp(-dt * 11);
    let hareketli = girisT < 2.6;
    girisT += dt;
    iller.forEach((il) => {
      const t = yumusak(Math.min(1, Math.max(0, (girisT - 0.15 - (il.km / enUzak) * 1.35) / 0.75)));
      il.kalk += (il.hedefKalk - il.kalk) * k;
      il.sol += (il.hedefSol - il.sol) * k;
      if (Math.abs(il.hedefKalk - il.kalk) > 0.02 || Math.abs(il.hedefSol - il.sol) > 0.004) hareketli = true;
      il.kati.scale.y = 0.06 + 0.94 * t;
      il.grup.position.y = il.kalk;
      gecici.copy(koyu).lerp(il.renk, il.sol * (0.25 + 0.75 * t));
      il.ust.color.copy(gecici).lerp(beyaz, (il.kalk / 13) * 0.22);
      il.yan.color.copy(gecici).multiplyScalar(0.5);
      if (il.etiket) il.etiket.material.opacity = Math.max(0, t * 3 - 2) * (0.15 + 0.85 * il.sol);
    });
    halkalar.forEach((h) => {
      const f = azHareket ? 0.35 : (simdi / 2600 + h.userData.faz) % 1;
      h.visible = girisT > 1 && (!azHareket || h.userData.faz === 0);
      h.scale.setScalar(12 + f * 62);
      h.position.y = ankara.h + 2.5 + ankara.kalk;
      h.material.opacity = 0.75 * (1 - f);
    });
    if (hat) {
      hatT += dt;
      const f = Math.min(1, hatT / 0.65), n = hat.geometry.index.count;
      hat.geometry.setDrawRange(0, Math.floor((yumusak(f) * n) / 48) * 48);
      if (!azHareket) {
        yuk.visible = true;
        egri.getPoint(f < 1 ? yumusak(f) : ((hatT - 0.65) / 1.7) % 1, yuk.position);
        hareketli = true;
      }
    }
    egim.x += (egim.hx - egim.x) * k * 0.4;
    egim.y += (egim.hy - egim.y) * k * 0.4;
    if (Math.abs(egim.hx - egim.x) + Math.abs(egim.hy - egim.y) > 0.0008) hareketli = true;
    dunya.rotation.set(egim.y, egim.x, 0);
    renderer.render(sahne, kamera);
    if (hareketli || (!azHareket && simdi < uyanik)) kare = requestAnimationFrame(ciz);
  }
  function uyandir() {
    uyanik = performance.now() + 8000;
    if (!kare && gorunur) { son = performance.now(); kare = requestAnimationFrame(ciz); }
  }

  // --- kamera haritayı kutuya sığdırır
  function boyutla() {
    const w = kutu.clientWidth, h = kutu.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    kamera.aspect = w / h;
    kamera.updateProjectionMatrix();
    const yon = new Vector3(0, w < 700 ? 2.6 : 1.75, 1).normalize(), hedef = new Vector3(0, 0, 0), p = new Vector3();
    const sigar = () => {
      kamera.position.copy(yon).multiplyScalar(uzak).add(hedef);
      kamera.lookAt(hedef);
      kamera.updateMatrixWorld();
      let alt = 9, ust = -9, tamam = true;
      for (const x of [-506, 506]) for (const y of [0, 24]) for (const z of [-223, 223]) {
        p.set(x, y, z).project(kamera);
        if (Math.abs(p.x) > 0.97) tamam = false;
        alt = Math.min(alt, p.y);
        ust = Math.max(ust, p.y);
      }
      return { tamam: tamam && ust - alt < 1.84, orta: (alt + ust) / 2 };
    };
    let uzak = 600;
    while (!sigar().tamam && uzak < 5000) uzak += 20;
    for (let i = 0; i < 4; i++) { hedef.z -= sigar().orta * uzak * 0.3; }
    while (!sigar().tamam && uzak < 5000) uzak += 20;
    uyandir();
  }

  // --- fare ve dokunma
  const isin = new Raycaster(), nokta = new Vector2();
  function bul(e) {
    const r = tuval.getBoundingClientRect();
    nokta.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
    isin.setFromCamera(nokta, kamera);
    const s = isin.intersectObjects(kaplar, false)[0];
    return s ? s.object.userData.il : null;
  }
  tuval.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const il = bul(e);
    if (!azHareket) { egim.hx = nokta.x * 0.07; egim.hy = -nokta.y * 0.035; }
    tuval.style.cursor = il ? "pointer" : "";
    if (il && il !== secili) onUstunde(il.plaka);
    uyandir();
  });
  tuval.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "touch") return;
    egim.hx = egim.hy = 0;
    onUstunde(null);
    uyandir();
  });
  tuval.addEventListener("click", (e) => {
    const il = bul(e);
    if (il) onSec(il.plaka, e.pointerType === "touch");
  });
  tuval.addEventListener("webglcontextlost", () => { gorunur = false; tuval.remove(); kutu.classList.remove("harita-3b"); });

  new ResizeObserver(boyutla).observe(kutu);
  new IntersectionObserver((g) => { gorunur = g[0].isIntersecting && tuval.isConnected; if (gorunur) uyandir(); }).observe(kutu);
  boyutla();
  renderer.render(sahne, kamera);
  kutu.appendChild(tuval);
  kutu.classList.add("harita-3b");
  uyandir();
  return {
    sec,
    suz: (s) => { suzgec = s; hedefler(); },
    ekranda: (plaka) => { // il merkezinin ekrandaki yeri (test ve ipucu için)
      const il = iller.get(String(plaka)), r = tuval.getBoundingClientRect(), p = new Vector3(il.x, il.h + il.kalk, il.z);
      dunya.updateMatrixWorld();
      p.applyMatrix4(dunya.matrixWorld).project(kamera);
      return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height];
    }
  };
}
