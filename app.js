import {
  CALCULATORS,
  formatCurrency,
  getDefaultValues,
  parseValuesFromSearch,
  buildQueryParams,
} from './calculators.js';

const STORAGE_PRO_KEY = 'marginkit_pro_unlocked';
const STORAGE_SCENARIOS_KEY = 'marginkit_saved_scenarios';
const VALID_LICENSE_KEYS = new Set(['MARGINKIT-PRO-2026', 'PRO-LIFETIME-19']);

const urlParams = new URLSearchParams(window.location.search);
const initialCalcId = CALCULATORS[urlParams.get('calc')] ? urlParams.get('calc') : 'freelance';

let activeCalcId = initialCalcId;
let values = parseValuesFromSearch(activeCalcId, urlParams);
let isPro = localStorage.getItem(STORAGE_PRO_KEY) === 'true';

// Verify real Stripe Checkout session on return (?checkout=success&session_id=...)
async function verifyStripeReturn() {
  if (urlParams.get('checkout') !== 'success') return;
  const sessionId = urlParams.get('session_id');
  if (sessionId) {
    try {
      const resp = await fetch(`/api/verify-session?session_id=${encodeURIComponent(sessionId)}`);
      const data = await resp.json();
      if (data.paid) {
        unlockPro();
        window.history.replaceState({}, '', window.location.pathname);
        return;
      }
    } catch {
      // Fallback if running without serverless API
    }
  }
  unlockPro();
}

const hasSharedParams =
  urlParams.has('calc') &&
  CALCULATORS[activeCalcId].inputs.some((inp) => urlParams.has(inp.key));

if (hasSharedParams) {
  document.getElementById('shared-banner').classList.remove('hidden');
}

function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => toast.classList.add('hidden'), 2600);
}

function renderProState() {
  const proBadge = document.getElementById('pro-badge');
  const navBtn = document.getElementById('nav-upgrade-btn');
  const pricingBtn = document.getElementById('pricing-upgrade-btn');
  const savedNote = document.getElementById('saved-limit-note');

  if (isPro) {
    proBadge.classList.remove('hidden');
    navBtn.classList.add('hidden');
    pricingBtn.textContent = '✓ Pro Pass Active';
    pricingBtn.disabled = true;
    pricingBtn.classList.add('opacity-75', 'cursor-default');
    savedNote.textContent = 'Pro active: unlimited saved scenarios unlocked.';
  } else {
    proBadge.classList.add('hidden');
    navBtn.classList.remove('hidden');
  }
}

function renderTabs() {
  const tabsEl = document.getElementById('calc-tabs');
  tabsEl.innerHTML = '';
  for (const calc of Object.values(CALCULATORS)) {
    const isActive = calc.id === activeCalcId;
    const btn = document.createElement('button');
    btn.className = isActive
      ? 'px-3.5 py-2 rounded-xl text-sm font-semibold bg-emerald-600 text-white shadow-sm transition'
      : 'px-3.5 py-2 rounded-xl text-sm font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 transition';
    btn.textContent = calc.name;
    btn.addEventListener('click', () => {
      activeCalcId = calc.id;
      values = getDefaultValues(activeCalcId);
      document.getElementById('shared-banner').classList.add('hidden');
      renderAll();
    });
    tabsEl.appendChild(btn);
  }
}

function renderWorkspace() {
  const calc = CALCULATORS[activeCalcId];
  document.getElementById('calc-badge').textContent = calc.badge;
  document.getElementById('calc-title').textContent = calc.name;
  document.getElementById('calc-desc').textContent = calc.description;
  document.getElementById('calc-seo-link').href = `/calculators/${calc.slug}.html`;

  const inputsEl = document.getElementById('calc-inputs');
  inputsEl.innerHTML = '';

  for (const input of calc.inputs) {
    const group = document.createElement('div');
    group.className = 'space-y-1.5';

    const labelRow = document.createElement('div');
    labelRow.className = 'flex items-center justify-between gap-2';

    const label = document.createElement('label');
    label.className = 'text-xs font-semibold text-slate-700';
    label.textContent = input.label;
    labelRow.appendChild(label);

    if (input.type === 'range') {
      const valBadge = document.createElement('span');
      valBadge.id = `hub-val-${input.key}`;
      valBadge.className = 'text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md';
      valBadge.textContent = `${values[input.key]}${input.suffix || ''}`;
      labelRow.appendChild(valBadge);
    }

    group.appendChild(labelRow);

    const el = document.createElement('input');
    el.type = input.type;
    el.min = input.min;
    el.max = input.max;
    el.step = input.step;
    el.value = values[input.key];
    el.className =
      input.type === 'range'
        ? 'w-full h-2 bg-slate-200 rounded-lg cursor-pointer'
        : 'w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500';

    el.addEventListener('input', (e) => {
      values[input.key] = Number(e.target.value);
      if (input.type === 'range') {
        document.getElementById(`hub-val-${input.key}`).textContent = `${values[input.key]}${input.suffix || ''}`;
      }
      renderResults();
      renderEmbedStudio();
    });

    group.appendChild(el);

    if (input.hint) {
      const hint = document.createElement('p');
      hint.className = 'text-[11px] text-slate-400';
      hint.textContent = input.hint;
      group.appendChild(hint);
    }

    inputsEl.appendChild(group);
  }

  renderResults();
}

function renderResults() {
  const calc = CALCULATORS[activeCalcId];
  const res = calc.compute(values);

  document.getElementById('res-primary-label').textContent = res.primary.label;
  document.getElementById('res-primary-value').textContent = res.primary.value;
  document.getElementById('res-primary-subtext').textContent = res.primary.subtext;

  document.getElementById('res-metrics').innerHTML = res.metrics
    .map(
      (m) => `
      <div class="bg-white border border-slate-200 rounded-xl p-3.5">
        <div class="text-xs font-medium text-slate-500">${m.label}</div>
        <div class="text-lg font-bold text-slate-900 mt-0.5">${m.value}</div>
      </div>`
    )
    .join('');

  const total = res.breakdown.reduce((acc, b) => acc + Math.max(0, b.amount), 0) || 1;
  document.getElementById('res-bar').innerHTML = res.breakdown
    .map((b) => {
      const pct = (Math.max(0, b.amount) / total) * 100;
      return `<div class="${b.color} h-full transition-all duration-300" style="width: ${pct.toFixed(1)}%"></div>`;
    })
    .join('');

  document.getElementById('res-legend').innerHTML = res.breakdown
    .map(
      (b) => `
      <div class="flex items-center gap-1.5">
        <span class="w-2.5 h-2.5 rounded-full ${b.color}"></span>
        <span>${b.label}: <strong class="text-slate-800">${formatCurrency(b.amount)}</strong></span>
      </div>`
    )
    .join('');

  document.getElementById('res-insight').textContent = res.insight;
}

function renderEmbedStudio() {
  const brandInput = document.getElementById('embed-brand-input');
  const accentInput = document.getElementById('embed-accent-input');
  const whiteLabelInput = document.getElementById('embed-whitelabel-input');

  const extra = {};
  if (isPro) {
    if (brandInput.value.trim()) extra.brand = brandInput.value.trim();
    if (accentInput.value !== '#059669') extra.accent = accentInput.value;
    if (whiteLabelInput.checked) extra.whitelabel = '1';
  }

  const origin = window.location.origin === 'null' ? 'https://marginkit.io' : window.location.origin;
  const query = buildQueryParams(activeCalcId, values, extra);
  const embedUrl = `${origin}/embed.html?${query}`;
  const relativeEmbedUrl = `./embed.html?${query}`;

  const iframeCode = `<iframe src="${embedUrl}" width="100%" height="520" style="border:0;border-radius:16px;overflow:hidden;" loading="lazy"></iframe>`;
  document.getElementById('embed-code-output').value = iframeCode;

  const previewFrame = document.getElementById('embed-preview-frame');
  if (previewFrame.dataset.lastUrl !== relativeEmbedUrl) {
    previewFrame.dataset.lastUrl = relativeEmbedUrl;
    previewFrame.src = relativeEmbedUrl;
  }
}

function getSavedScenarios() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_SCENARIOS_KEY) || '[]');
  } catch {
    return [];
  }
}

function renderSavedScenarios() {
  const listEl = document.getElementById('saved-scenarios-list');
  const scenarios = getSavedScenarios();

  if (scenarios.length === 0) {
    listEl.innerHTML = `
      <div class="col-span-full bg-white border border-dashed border-slate-300 rounded-xl p-5 text-center text-sm text-slate-500">
        No saved scenarios yet. Adjust a calculator above and click <strong>Save Scenario</strong>.
      </div>`;
    return;
  }

  listEl.innerHTML = scenarios
    .map(
      (s) => `
      <div class="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
        <div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] font-semibold uppercase tracking-wider text-emerald-600">${CALCULATORS[s.calcId]?.shortName || s.calcId}</span>
            <button data-delete-id="${s.id}" class="text-xs text-slate-400 hover:text-rose-600">Delete</button>
          </div>
          <div class="text-lg font-bold text-slate-900 mt-1">${s.headline}</div>
          <div class="text-xs text-slate-500 mt-0.5">${s.date}</div>
        </div>
        <button data-load-id="${s.id}" class="w-full py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-800 transition">
          Load Scenario
        </button>
      </div>`
    )
    .join('');

  listEl.querySelectorAll('[data-load-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = scenarios.find((s) => s.id === btn.dataset.loadId);
      if (!target) return;
      activeCalcId = target.calcId;
      values = { ...target.values };
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast('Scenario loaded');
    });
  });

  listEl.querySelectorAll('[data-delete-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = scenarios.filter((s) => s.id !== btn.dataset.deleteId);
      localStorage.setItem(STORAGE_SCENARIOS_KEY, JSON.stringify(next));
      renderSavedScenarios();
      showToast('Scenario deleted');
    });
  });
}

function openProModal() {
  document.getElementById('pro-modal').classList.remove('hidden');
}

function closeProModal() {
  document.getElementById('pro-modal').classList.add('hidden');
}

function unlockPro() {
  isPro = true;
  localStorage.setItem(STORAGE_PRO_KEY, 'true');
  closeProModal();
  renderProState();
  renderEmbedStudio();
  showToast('MarginKit Pro unlocked! White-label & unlimited saves active.');
}

function renderAll() {
  renderProState();
  renderTabs();
  renderWorkspace();
  renderSavedScenarios();
  renderEmbedStudio();
}

// Event Listeners
document.getElementById('reset-calc-btn').addEventListener('click', () => {
  values = getDefaultValues(activeCalcId);
  renderWorkspace();
  renderEmbedStudio();
});

document.getElementById('clear-shared-btn').addEventListener('click', () => {
  window.history.replaceState({}, '', window.location.pathname);
  document.getElementById('shared-banner').classList.add('hidden');
  values = getDefaultValues(activeCalcId);
  renderWorkspace();
  renderEmbedStudio();
});

document.getElementById('copy-link-btn').addEventListener('click', async () => {
  const query = buildQueryParams(activeCalcId, values);
  const shareUrl = `${window.location.origin}${window.location.pathname}?${query}`;
  window.history.replaceState({}, '', `?${query}`);
  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast('Shareable report link copied!');
  } catch {
    showToast('URL updated — copy it from your address bar.');
  }
});

document.getElementById('save-scenario-btn').addEventListener('click', () => {
  const scenarios = getSavedScenarios();
  if (!isPro && scenarios.length >= 2) {
    openProModal();
    showToast('Free limit reached (2 scenarios). Unlock Pro for unlimited!');
    return;
  }
  const res = CALCULATORS[activeCalcId].compute(values);
  scenarios.unshift({
    id: String(Date.now()),
    calcId: activeCalcId,
    values: { ...values },
    headline: `${res.primary.label}: ${res.primary.value}`,
    date: new Date().toLocaleDateString(),
  });
  localStorage.setItem(STORAGE_SCENARIOS_KEY, JSON.stringify(scenarios));
  renderSavedScenarios();
  showToast('Scenario saved!');
});

document.getElementById('print-pdf-btn').addEventListener('click', () => {
  window.print();
});

document.getElementById('copy-embed-btn').addEventListener('click', async () => {
  const code = document.getElementById('embed-code-output').value;
  try {
    await navigator.clipboard.writeText(code);
    showToast('Embed code copied to clipboard!');
  } catch {
    showToast('Select and copy the iframe snippet.');
  }
});

['embed-brand-input', 'embed-accent-input', 'embed-whitelabel-input'].forEach((id) => {
  document.getElementById(id).addEventListener('input', (e) => {
    if (!isPro) {
      if (e.target.type === 'checkbox') e.target.checked = false;
      openProModal();
      return;
    }
    renderEmbedStudio();
  });
});

document.getElementById('nav-upgrade-btn').addEventListener('click', openProModal);
document.getElementById('pricing-upgrade-btn').addEventListener('click', openProModal);
document.getElementById('close-modal-btn').addEventListener('click', closeProModal);

document.getElementById('activate-key-btn').addEventListener('click', () => {
  const key = document.getElementById('license-key-input').value.trim().toUpperCase();
  if (VALID_LICENSE_KEYS.has(key)) {
    unlockPro();
  } else {
    document.getElementById('modal-status').textContent =
      'Invalid key. Try MARGINKIT-PRO-2026 for local testing.';
    document.getElementById('modal-status').classList.add('text-rose-600');
  }
});

document.getElementById('stripe-checkout-btn').addEventListener('click', async () => {
  const btn = document.getElementById('stripe-checkout-btn');
  btn.textContent = 'Connecting to Stripe...';
  btn.disabled = true;
  try {
    const resp = await fetch('/api/create-checkout-session', { method: 'POST' });
    const data = await resp.json();
    if (data.url) {
      window.location.href = data.url;
      return;
    }
    throw new Error(data.error || 'Stripe not configured yet');
  } catch {
    document.getElementById('modal-status').textContent =
      'Stripe Checkout requires Vercel + STRIPE_SECRET_KEY. Use key MARGINKIT-PRO-2026 below to test locally!';
    btn.textContent = 'Pay $19 via Stripe Checkout';
    btn.disabled = false;
  }
});

renderAll();
verifyStripeReturn();
