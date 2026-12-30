const T = {
  en: {
    tagline: 'name the ground from a satellite pixel',
    h1: 'Thirty-six numbers, one kind of ground.',
    lede: 'Each pixel in a Landsat scene carries four spectral readings across nine regions. This model reads the thirty-six numbers and names what is under them: soil, crop, stubble, mixture.',
    grid: 'The pixel', truth: 'actual',
    hint: 'Real pixels from the 2,000 the model was tested on',
    tune: 'Move a band group', visible: 'Visible', red: 'Red', nir: 'Near infrared', thermal: 'Thermal',
    verdict: 'The model says', bandcap: 'Band means: visible, red, near infrared, thermal',
    facc: 'accuracy on 2,000 held-out pixels', ff1: 'macro F1 across six classes', fbase: 'majority-class baseline',
    fine: 'Six of the seven documented classes appear in the data; class 6 has no rows in either file. Trained and tested on the split that ships with the dataset.',
    right: 'matches the label', wrong: 'and the label is', conf: 'confidence',
    names: { 'red soil': 'red soil', 'cotton crop': 'cotton crop', 'grey soil': 'grey soil', 'damp grey soil': 'damp grey soil', 'soil with vegetation stubble': 'vegetation stubble', 'mixture': 'mixture' }
  },
  ar: {
    tagline: 'اعرف الأرض من بكسل قمر صناعي',
    h1: 'ستة وثلاثون رقمًا، ونوع واحد من الأرض.',
    lede: 'كل بكسل في مشهد من لاندسات بيحمل أربع قراءات طيفية على تسع مناطق. الموديل بيقرأ الأرقام الستة والثلاثين ويقول اللي تحتها: تربة، محصول، بقايا نبات، خليط.',
    grid: 'البكسل', truth: 'الحقيقة',
    hint: 'بكسلات حقيقية من الـ٢٠٠٠ اللي الموديل اتاختبار عليهم',
    tune: 'حرّك مجموعة نطاقات', visible: 'المرئي', red: 'الأحمر', nir: 'تحت الحمراء القريبة', thermal: 'الحرارية',
    verdict: 'الموديل بيقول', bandcap: 'متوسطات النطاقات: المرئي، الأحمر، تحت الحمراء القريبة، الحرارية',
    facc: 'دقة على ٢٠٠٠ بكسل مش شافهم', ff1: 'مقياس F1 على ست فئات', fbase: 'خط الأساس لأكبر فئة',
    fine: 'ستة من الفئات السبع المذكورة موجودة في البيانات؛ الفئة السادسة مالهاش صفوف في أي من الملفين. التدريب والاختبار على التقسيم اللي بييجي مع الداتاسِت.',
    right: 'مطابق للتصنيف', wrong: 'والتصنيف هو', conf: 'ثقة',
    names: { 'red soil': 'تربة حمراء', 'cotton crop': 'قطن', 'grey soil': 'تربة رمادية', 'damp grey soil': 'تربة رمادية رطبة', 'soil with vegetation stubble': 'بقايا نبات', 'mixture': 'خليط' }
  }
};

const state = { lang: 'en', i: 0, samples: [], bands: [], base: [], offsets: { vis: 0, red: 0, nir: 0, thermal: 0 } };
const $ = (s) => document.querySelector(s);
const GROUPS = { vis: [0,1,2,3,4,5,6,7,8], red: [9,10,11,12,13,14,15,16,17], nir: [18,19,20,21,22,23,24,25,26], thermal: [27,28,29,30,31,32,33,34,35] };

function paint() {
  const t = T[state.lang];
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i]').forEach((el) => {
    const v = t[el.dataset.i];
    if (typeof v === 'string') el.textContent = v;
  });
  $('#en').classList.toggle('on', state.lang === 'en');
  $('#ar').classList.toggle('on', state.lang === 'ar');
  $('#idx').textContent = `${state.i + 1} / ${state.samples.length}`;
  $('#truth').textContent = t.names[state.samples[state.i].truth];
  drawPixel();
  render(last);
}

function shade(v) {
  const x = Math.max(0, Math.min(1, (v - 60) / 90));
  const r = Math.round(58 + 150 * x), g = Math.round(84 + 92 * x), b = Math.round(52 + 40 * x);
  return `rgb(${r},${g},${b})`;
}

function drawPixel() {
  $('#grid').innerHTML = state.bands.map((v) => `<i style="background:${shade(v)}"></i>`).join('');
  const means = Object.keys(GROUPS).map((k) => {
    const g = GROUPS[k];
    return g.reduce((a, i) => a + state.bands[i], 0) / g.length;
  });
  $('#bands').innerHTML = means.map((m) => `<b style="height:${Math.round(10 + m / 2)}px;background:${shade(m)}"></b>`).join('');
}

function recompute() {
  state.bands = state.base.map((v, i) => {
    let d = 0;
    for (const k of Object.keys(GROUPS)) if (GROUPS[k].includes(i)) d = state.offsets[k];
    return Math.max(1, Math.round(v * (1 + d / 100)));
  });
  drawPixel();
  predict();
}

let last = null;

function render(data) {
  if (!data) return;
  const t = T[state.lang];
  $('#top').textContent = t.names[data.top.name] || data.top.name;
  const agree = $('#agree');
  const hit = data.truth && data.top.name === data.truth;
  agree.textContent = data.truth
    ? (hit ? t.right : `${t.wrong} ${t.names[data.truth] || data.truth}`)
    : '';
  agree.className = 'agree ' + (data.truth ? (hit ? 'ok' : 'no') : '');
  $('#bars').innerHTML = data.scores.map((s, i) =>
    `<li class="${i === 0 ? 'first' : ''}"><div class="t"><span>${t.names[s.name] || s.name}</span><div class="track"><div class="fill" style="width:${Math.max(1.2, s.p)}%"></div></div></div><span class="p">${s.p < 0.1 ? "&lt;0.1" : s.p}%</span></li>`
  ).join('');
}

async function predict() {
  const res = await fetch('/api/predict', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bands: state.bands, truth: state.samples[state.i].truth })
  });
  last = await res.json();
  render(last);
}

function load(i) {
  state.i = (i + state.samples.length) % state.samples.length;
  state.base = state.samples[state.i].bands.slice();
  state.offsets = { vis: 0, red: 0, nir: 0, thermal: 0 };
  document.querySelectorAll('.sl input').forEach((el) => { el.value = 0; el.nextElementSibling.textContent = '0'; });
  $('#idx').textContent = `${state.i + 1} / ${state.samples.length}`;
  $('#truth').textContent = T[state.lang].names[state.samples[state.i].truth];
  recompute();
}

async function meta() {
  const res = await fetch('/api/meta');
  const { results, samples } = await res.json();
  state.samples = samples;
  $('#fAcc').textContent = results.accuracy.toFixed(1) + '%';
  $('#fF1').textContent = results.macro_f1.toFixed(1);
  $('#fBase').textContent = results.majority_baseline.toFixed(1) + '%';
  load(0);
}

$('#en').addEventListener('click', () => { state.lang = 'en'; paint(); });
$('#ar').addEventListener('click', () => { state.lang = 'ar'; paint(); });
$('#prev').addEventListener('click', () => load(state.i - 1));
$('#next').addEventListener('click', () => load(state.i + 1));
document.querySelectorAll('.sl input').forEach((el) => {
  el.addEventListener('input', () => {
    const key = { vis: 'vis', red: 'red', nir: 'nir', thermal: 'thermal' }[el.id];
    state.offsets[key] = Number(el.value);
    el.nextElementSibling.textContent = el.value;
    recompute();
  });
});

meta();
paint();
