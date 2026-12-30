const T = {
  en: {
    tagline: 'land cover, read from six Landsat bands',
    eyebrow: 'Landsat 5 TM · held-out test set',
    title: 'Every held-out pixel, on one canvas.',
    lede: 'Two thousand pixels the model never trained on, painted in false colour from their own bands. Pan the scene, zoom in, and click any pixel to have it named.',
    m1: 'pixels right', m2: 'macro F1', m3: 'pixels in the scene',
    atlas: 'Scene atlas',
    atlashint: 'Drag to pan · scroll to zoom · click to inspect',
    reset: 'Fit',
    loading: 'Reading the scene',
    legend: 'Classes',
    emptytitle: 'Click a pixel',
    emptybody: 'The inspector opens here with the class, how sure the model is, the two it nearly chose, and the pixel\u2019s own band values.',
    pixel: 'Pixel',
    confidence: 'Confidence',
    truth: 'True class',
    runners: 'What it nearly was',
    bands: 'The six bands it reads first',
    fine: 'Thirty-six values: six bands across six moments. The model sees all of them; the colours here come from the first three.',
    right: 'right', wrong: 'wrong',
    footnote: 'Statlog Landsat, 4,435 training pixels and 2,000 held out. Class 6 has no rows in either file, so the model cannot answer it.'
  },
  ar: {
    tagline: 'الغطاء الأرضي من ستة نطاقات لاندسات',
    eyebrow: 'لاندسات ٥ · بيانات الاختبار',
    title: 'كل بكسل في الاختبار، على لوحة واحدة.',
    lede: 'ألفا بكسل ما شافهم الموديل في التدريب، مرسومين بألوان زائفة من نطاقاتهم. حرّك اللوحة، قرّب، واضغط على أي بكسل يتسمّى.',
    m1: 'بكسل صح', m2: 'ماكرو F1', m3: 'بكسل في اللوحة',
    atlas: 'أطلس المشهد',
    atlashint: 'اسحب للتحريك · عجلة الماوس للتقريب · اضغط للمعاينة',
    reset: 'ملاءمة',
    loading: 'بيقرا المشهد',
    legend: 'الفئات',
    emptytitle: 'اضغط على بكسل',
    emptybody: 'هنا يفتح الفاحص: الفئة، وثقة الموديل، والفئتين اللي كان قريب يختارهم، وقيم النطاقات بتاعة البكسل.',
    pixel: 'بكسل',
    confidence: 'الثقة',
    truth: 'الفئة الحقيقية',
    runners: 'كان قريب يبقى',
    bands: 'أول ست نطاقات بيقراها',
    fine: 'ستة وتلاتين قيمة: ستة نطاقات على ست لحظات. الموديل شايفهم كلهم، والألوان هنا من أول تلاتة.',
    right: 'صح', wrong: 'غلط',
    footnote: 'ستاتلوج لاندسات، ٤٤٣٥ بكسل للتدريب و٢٠٠٠ للاختبار. الفئة السادسة مالهاش صفوف في الملفين، فالموديل مش بيقدر يقولها.'
  }
};

const CLASS_AR = {
  'red soil': 'تربة حمراء',
  'cotton crop': 'قطن',
  'grey soil': 'تربة رمادية',
  'damp grey soil': 'تربة رمادية رطبة',
  'soil with vegetation stubble': 'تربة عليها بقايا نبات',
  'mixture': 'خليط'
};

const COLS = 56;
const BASE = 18;

const state = {
  lang: 'en',
  pixels: [],
  zoom: 1,
  ox: 0,
  oy: 0,
  hover: -1,
  picked: -1,
  filter: null,
  fitted: false,
  touched: false
};

const cv = document.getElementById('atlas');
const ctx = cv.getContext('2d');
const tip = document.getElementById('tip');
const stage = document.getElementById('stage');
const inspector = document.getElementById('inspector');
const emptyBox = document.getElementById('empty');
const filledBox = document.getElementById('filled');

const d = () => T[state.lang];
const nameOf = (n) => (state.lang === 'ar' ? (CLASS_AR[n] || n) : n);
const isNarrow = () => window.matchMedia('(max-width: 860px)').matches;

let STRETCH = null;

function stretchOf(pixels) {
  const pick = [3, 2, 1];
  return pick.map((band) => {
    const vals = pixels.map((p) => p.b[band]).sort((a, b) => a - b);
    const lo = vals[Math.floor(vals.length * 0.02)];
    const hi = vals[Math.floor(vals.length * 0.98)];
    return [lo, Math.max(lo + 1, hi)];
  });
}

function colour(b) {
  const st = STRETCH || [[0, 255], [0, 255], [0, 255]];
  const pick = [3, 2, 1];
  const ch = pick.map((band, k) => {
    const [lo, hi] = st[k];
    const t = Math.max(0, Math.min(1, (b[band] - lo) / (hi - lo)));
    return Math.round(12 + 232 * Math.pow(t, 0.9));
  });
  return `rgb(${ch[0]},${ch[1]},${ch[2]})`;
}

function fitView() {
  if (!state.pixels.length) return;
  const rows = Math.ceil(state.pixels.length / COLS);
  const r = stage.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const fit = 0.96 * Math.min(r.width / (COLS * BASE), r.height / (rows * BASE));
  state.zoom = Math.max(0.28, Math.min(1, fit));
  state.ox = Math.max(0, (r.width - COLS * BASE * state.zoom) / 2);
  state.oy = Math.max(0, (r.height - rows * BASE * state.zoom) / 2);
  state.fitted = true;
}

function resize() {
  const r = stage.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.max(1, Math.round(r.width * dpr));
  cv.height = Math.max(1, Math.round(r.height * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!state.fitted) fitView();
  draw();
}

function tileAt(px, py) {
  const s = BASE * state.zoom;
  const cx = Math.floor((px - state.ox) / s);
  const cy = Math.floor((py - state.oy) / s);
  if (cx < 0 || cx >= COLS || cy < 0) return -1;
  const i = cy * COLS + cx;
  return i < state.pixels.length ? i : -1;
}

function draw() {
  const w = cv.width / (window.devicePixelRatio || 1);
  const h = cv.height / (window.devicePixelRatio || 1);
  ctx.clearRect(0, 0, w, h);
  if (!state.pixels.length) return;
  const s = BASE * state.zoom;
  const firstCol = Math.max(0, Math.floor(-state.ox / s));
  const lastCol = Math.min(COLS - 1, Math.ceil((w - state.ox) / s));
  const firstRow = Math.max(0, Math.floor(-state.oy / s));
  const lastRow = Math.ceil((h - state.oy) / s);
  const gap = state.zoom > 1.4 ? 1 : 0;

  for (let ry = firstRow; ry <= lastRow; ry++) {
    for (let cx = firstCol; cx <= lastCol; cx++) {
      const p = state.pixels[ry * COLS + cx];
      if (!p) continue;
      const x = state.ox + cx * s;
      const y = state.oy + ry * s;
      let alpha = 1;
      if (state.filter && p.t !== state.filter) alpha = 0.13;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = colour(p.b);
      ctx.fillRect(x, y, s - gap, s - gap);
    }
  }
  ctx.globalAlpha = 1;

  const hi = state.picked >= 0 ? state.picked : state.hover;
  if (hi >= 0) {
    const cx = hi % COLS;
    const ry = Math.floor(hi / COLS);
    const x = state.ox + cx * s;
    const y = state.oy + ry * s;
    ctx.strokeStyle = 'rgba(6, 10, 7, .9)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x - 1.5, y - 1.5, s + 2, s + 2);
    ctx.strokeStyle = '#b6f36a';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(x - 1.5, y - 1.5, s + 2, s + 2);
  }
}

let dragging = false;
let moved = 0;
let lastX = 0;
let lastY = 0;

stage.addEventListener('pointerdown', (e) => {
  if (e.target !== cv) return;
  dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY;
  stage.classList.add('dragging');
  cv.setPointerCapture(e.pointerId);
});

stage.addEventListener('pointermove', (e) => {
  const r = stage.getBoundingClientRect();
  const px = e.clientX - r.left;
  const py = e.clientY - r.top;
  if (dragging) {
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    moved += Math.abs(dx) + Math.abs(dy);
    state.touched = true;
    state.ox += dx; state.oy += dy;
    lastX = e.clientX; lastY = e.clientY;
    draw();
    return;
  }
  const i = tileAt(px, py);
  if (i !== state.hover) { state.hover = i; draw(); }
  if (i >= 0) {
    const p = state.pixels[i];
    tip.hidden = false;
    tip.textContent = `${nameOf(p.p)} · ${p.c}%`;
    tip.style.left = px + 'px';
    tip.style.top = py + 'px';
  } else {
    tip.hidden = true;
  }
});

stage.addEventListener('pointerup', (e) => {
  if (!dragging) return;
  dragging = false;
  stage.classList.remove('dragging');
  if (moved < 6) {
    const r = stage.getBoundingClientRect();
    const i = tileAt(e.clientX - r.left, e.clientY - r.top);
    if (i >= 0) pick(i);
  }
});

stage.addEventListener('pointerleave', () => { tip.hidden = true; });

stage.addEventListener('wheel', (e) => {
  e.preventDefault();
  const r = stage.getBoundingClientRect();
  const px = e.clientX - r.left;
  const py = e.clientY - r.top;
  const before = state.zoom;
  const next = Math.min(4, Math.max(0.28, before * (e.deltaY < 0 ? 1.12 : 0.89)));
  if (next === before) return;
  state.touched = true;
  state.ox = px - (px - state.ox) * (next / before);
  state.oy = py - (py - state.oy) * (next / before);
  state.zoom = next;
  draw();
}, { passive: false });

document.getElementById('zin').addEventListener('click', () => {
  state.zoom = Math.min(4, state.zoom * 1.25); draw();
});
document.getElementById('zout').addEventListener('click', () => {
  state.zoom = Math.max(0.28, state.zoom * 0.8); draw();
});
document.getElementById('zreset').addEventListener('click', () => {
  state.filter = null;
  state.touched = false;
  document.querySelectorAll('.chips button').forEach((b) => b.classList.remove('on'));
  fitView();
  draw();
});

function pick(i) {
  state.picked = i;
  const p = state.pixels[i];

  document.getElementById('pred').textContent = nameOf(p.p);
  document.getElementById('conf').textContent = p.c + '%';
  document.getElementById('confbar').style.width = Math.max(2, p.c) + '%';
  document.getElementById('truth').textContent = nameOf(p.t);

  const dot = document.getElementById('truthdot');
  dot.className = 'dot ' + (p.k ? 'ok' : 'no');
  const verdict = document.getElementById('verdict');
  verdict.textContent = p.k ? d().right : d().wrong;
  verdict.className = 'verdict ' + (p.k ? 'ok' : 'no');

  document.getElementById('bars').innerHTML = p.top.map((row, idx) => `
    <li class="${idx === 0 ? 'first' : ''}">
      <div class="row"><span>${nameOf(row[0])}</span><b>${row[1]}%</b></div>
      <div class="track"><div class="fill" style="width:${Math.max(1.5, row[1])}%"></div></div>
    </li>`).join('');

  const bands = p.b.slice(0, 36);
  const lo = Math.min(...bands);
  const hi = Math.max(...bands);
  document.getElementById('mosaic').innerHTML = bands.map((v) => {
    const t = hi > lo ? (v - lo) / (hi - lo) : 0.5;
    return `<span style="background:rgba(182,243,106,${(0.08 + 0.88 * t).toFixed(3)})"></span>`;
  }).join('');

  emptyBox.hidden = true;
  filledBox.hidden = false;
  if (isNarrow()) inspector.classList.add('open');
  draw();
}

document.getElementById('close').addEventListener('click', () => {
  inspector.classList.remove('open');
  state.picked = -1;
  emptyBox.hidden = false;
  filledBox.hidden = true;
  draw();
});

function legend() {
  const counts = {};
  state.pixels.forEach((p) => { counts[p.t] = (counts[p.t] || 0) + 1; });
  const box = document.getElementById('legend');
  box.innerHTML = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, n]) => {
      const sample = state.pixels.find((p) => p.t === name);
      return `<button type="button" data-c="${name}"><i style="background:${colour(sample.b)}"></i>${nameOf(name)} <b>${n}</b></button>`;
    }).join('');
  box.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => {
      state.filter = state.filter === b.dataset.c ? null : b.dataset.c;
      box.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.dataset.c === state.filter));
      draw();
    });
  });
}

function paintChrome() {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i]').forEach((el) => {
    const k = el.dataset.i;
    if (d()[k]) el.textContent = d()[k];
  });
  document.getElementById('en').classList.toggle('on', state.lang === 'en');
  document.getElementById('ar').classList.toggle('on', state.lang === 'ar');
}

document.getElementById('en').addEventListener('click', () => {
  state.lang = 'en'; paintChrome(); legend(); if (state.picked >= 0) pick(state.picked);
});
document.getElementById('ar').addEventListener('click', () => {
  state.lang = 'ar'; paintChrome(); legend(); if (state.picked >= 0) pick(state.picked);
});

window.addEventListener('resize', () => {
  if (!state.fitted) fitView();
  resize();
});

(async function boot() {
  paintChrome();
  resize();
  try {
    const res = await fetch('/api/scene');
    const body = await res.json();
    state.pixels = body.pixels;
    STRETCH = stretchOf(state.pixels);
    legend();
    document.getElementById('loading').hidden = true;
    resize();
    state.fitted = false;
    fitView();
    draw();
    new ResizeObserver(() => { if (!state.touched) { fitView(); } resize(); }).observe(stage);
  } catch (err) {
    document.getElementById('loading').innerHTML = '<p>Could not read the scene.</p>';
  }
})();
