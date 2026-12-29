import {
  CALCULATORS,
  CURRENCIES,
  formatCurrency,
  getDefaultValues,
  parseValuesFromSearch,
  buildQueryParams,
} from './calculators.js';

const STORAGE_PRO_KEY = 'marginkit_pro_unlocked';
const STORAGE_SCENARIOS_KEY = 'marginkit_saved_scenarios';
const STORAGE_CURRENCY_KEY = 'marginkit_currency';
const IS_LOCALHOST =
  window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
const VALID_LICENSE_KEYS = IS_LOCALHOST
  ? new Set(['MARGINKIT-PRO-2026', 'PRO-LIFETIME-19'])
  : new Set(['PRO-LIFETIME-19']);

const urlParams = new URLSearchParams(window.location.search);
const initialCalcId = CALCULATORS[urlParams.get('calc')] ? urlParams.get('calc') : 'freelance';
const urlCurrency = urlParams.get('currency')?.toUpperCase();

let activeCalcId = initialCalcId;
let values = parseValuesFromSearch(activeCalcId, urlParams);
let currency = CURRENCIES[urlCurrency]
  ? urlCurrency
  : CURRENCIES[localStorage.getItem(STORAGE_CURRENCY_KEY)]
  ? localStorage.getItem(STORAGE_CURRENCY_KEY)
  : 'USD';
let isPro = localStorage.getItem(STORAGE_PRO_KEY) === 'true';
let selectedCheckoutPlan = 'agency';

document.getElementById('currency-select').value = currency;

async function verifyStripeReturn() {
  if (urlParams.get('checkout') !== 'success') return;
  const sessionId = urlParams.get('session_id');
  if (sessionId) {
    try {
      const resp = await fetch(`/api/verify-session?session_id=${encodeURIComponent(sessionId)}`);
      const data = await resp.json();
      if (data.paid) {
        unlockPro();
        if (typeof window.gtag === 'function') {
          const paidPlan = urlParams.get('plan') === 'agency' ? 49 : 19;
          window.gtag('event', 'purchase', {
            transaction_id: sessionId,
            value: paidPlan,
            currency: 'USD',
          });
        }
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
  const agencyBtn = document.getElementById('pricing-agency-btn');
  const savedNote = document.getElementById('saved-limit-note');

  if (isPro) {
    proBadge.classList.remove('hidden');
    navBtn.classList.add('hidden');
    if (pricingBtn) {
      pricingBtn.textContent = '✓ Pass Active';
      pricingBtn.disabled = true;
      pricingBtn.classList.add('opacity-75', 'cursor-default');
    }
    if (agencyBtn) {
      agencyBtn.textContent = '✓ Pass Active';
      agencyBtn.disabled = true;
      agencyBtn.classList.add('opacity-75', 'cursor-default');
    }
    savedNote.textContent = 'Pro active: unlimited saved scenarios & side-by-side comparison unlocked.';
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

function renderPresets() {
  const presetsEl = document.getElementById('calc-presets');
  const calc = CALCULATORS[activeCalcId];
  presetsEl.innerHTML = '';
  for (const preset of calc.presets || []) {
    const btn = document.createElement('button');
    btn.className =
      'text-xs font-medium px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 hover:border-emerald-400 hover:text-emerald-800 transition';
    btn.textContent = preset.name;
    btn.addEventListener('click', () => {
      values = { ...values, ...preset.values };
      renderWorkspace();
      renderEmbedStudio();
      showToast(`Applied "${preset.name}" preset`);
    });
    presetsEl.appendChild(btn);
  }
}

function renderWorkspace() {
  const calc = CALCULATORS[activeCalcId];
  document.getElementById('calc-badge').textContent = calc.badge;
  document.getElementById('calc-title').textContent = calc.name;
  document.getElementById('calc-desc').textContent = calc.description;
  document.getElementById('calc-seo-link').href = `/calculators/${calc.slug}.html`;

  renderPresets();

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
  const res = calc.compute(values, currency);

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
        <span>${b.label}: <strong class="text-slate-800">${formatCurrency(b.amount, currency)}</strong></span>
      </div>`
    )
    .join('');

  document.getElementById('res-insight').textContent = res.insight;
}

function renderEmbedStudio() {
  const brandInput = document.getElementById('embed-brand-input');
  const accentInput = document.getElementById('embed-accent-input');
  const whiteLabelInput = document.getElementById('embed-whitelabel-input');
  const ctaTextInput = document.getElementById('embed-cta-text');
  const ctaUrlInput = document.getElementById('embed-cta-url');

  const extra = {};
  if (currency !== 'USD') extra.currency = currency;
  if (isPro) {
    if (brandInput.value.trim()) extra.brand = brandInput.value.trim();
    if (accentInput.value !== '#059669') extra.accent = accentInput.value;
    if (whiteLabelInput.checked) extra.whitelabel = '1';
    if (ctaTextInput?.value.trim() && ctaUrlInput?.value.trim()) {
      extra.ctaText = ctaTextInput.value.trim();
      extra.ctaUrl = ctaUrlInput.value.trim();
    }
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
  const compareEl = document.getElementById('scenario-compare-box');
  const scenarios = getSavedScenarios();

  if (scenarios.length === 0) {
    listEl.innerHTML = `
      <div class="col-span-full bg-white border border-dashed border-slate-300 rounded-xl p-5 text-center text-sm text-slate-500">
        No saved scenarios yet. Adjust a calculator above and click <strong>Save Scenario</strong> to compare options side-by-side.
      </div>`;
    compareEl.classList.add('hidden');
    return;
  }

  listEl.innerHTML = scenarios
    .map(
      (s) => `
      <div class="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3">
        <div>
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] font-semibold uppercase tracking-wider text-emerald-600">${CALCULATORS[s.calcId]?.shortName || s.calcId} • ${s.currency || 'USD'}</span>
            <button data-delete-id="${s.id}" class="text-xs text-slate-400 hover:text-rose-600">Delete</button>
          </div>
          <div class="text-base font-bold text-slate-900 mt-1">${s.headline}</div>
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
      if (target.currency && CURRENCIES[target.currency]) {
        currency = target.currency;
        document.getElementById('currency-select').value = currency;
      }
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

  // Side-by-side comparison for the latest 2 saved scenarios of the same calculator
  const sameCalc = scenarios.filter((s) => s.calcId === activeCalcId).slice(0, 2);
  if (sameCalc.length === 2) {
    const calc = CALCULATORS[activeCalcId];
    const [a, b] = sameCalc;
    const resA = calc.compute(a.values, a.currency || currency);
    const resB = calc.compute(b.values, b.currency || currency);

    compareEl.classList.remove('hidden');
    compareEl.innerHTML = `
      <div class="flex items-center justify-between">
        <h4 class="text-sm font-bold text-slate-900">Side-by-Side Comparison (${calc.shortName})</h4>
        <span class="text-xs text-slate-500">Latest 2 saved scenarios</span>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-xs sm:text-sm text-left border-collapse">
          <thead>
            <tr class="border-b border-slate-200 text-slate-500">
              <th class="py-2 pr-4">Metric</th>
              <th class="py-2 pr-4">Scenario A (Newest)</th>
              <th class="py-2">Scenario B (Previous)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">
            <tr class="font-bold text-emerald-700">
              <td class="py-2 pr-4">${resA.primary.label}</td>
              <td class="py-2 pr-4">${resA.primary.value}</td>
              <td class="py-2">${resB.primary.value}</td>
            </tr>
            ${resA.metrics
              .map(
                (m, i) => `
              <tr>
                <td class="py-2 pr-4 text-slate-600">${m.label}</td>
                <td class="py-2 pr-4 font-semibold text-slate-900">${m.value}</td>
                <td class="py-2 font-semibold text-slate-700">${resB.metrics[i]?.value || '—'}</td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>`;
  } else {
    compareEl.classList.add('hidden');
  }
}

function updatePrintHeader() {
  const company = isPro
    ? document.getElementById('proposal-company-input')?.value.trim()
    : '';
  const client = isPro
    ? document.getElementById('proposal-client-input')?.value.trim()
    : '';
  const companyEl = document.getElementById('print-company-name');
  const clientEl = document.getElementById('print-client-name');
  const dateEl = document.getElementById('print-report-date');
  if (companyEl) companyEl.textContent = company || 'MarginKit Financial Report';
  if (clientEl) {
    clientEl.textContent = client
      ? `Prepared for ${client}`
      : 'Generated at marginkit.io';
  }
  if (dateEl) dateEl.textContent = new Date().toLocaleDateString();
}

function exportCsv() {
  const calc = CALCULATORS[activeCalcId];
  const res = calc.compute(values, currency);
  const company = isPro
    ? document.getElementById('proposal-company-input')?.value.trim()
    : '';
  const client = isPro
    ? document.getElementById('proposal-client-input')?.value.trim()
    : '';
  const rows = [
    ['Prepared By', company || 'MarginKit (marginkit.io)'],
    ...(client ? [['Prepared For', client]] : []),
    ['Report Type', calc.name],
    ['Currency', currency],
    ['Date', new Date().toISOString().slice(0, 10)],
    [],
    ['Inputs', 'Value'],
    ...calc.inputs.map((inp) => [inp.label, String(values[inp.key])]),
    [],
    ['Results', 'Value'],
    [res.primary.label, res.primary.value],
    ...res.metrics.map((m) => [m.label, m.value]),
  ];

  const csv = rows
    .map((r) => r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `marginkit-${calc.slug}-${currency.toLowerCase()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('CSV report downloaded!');
}

function selectCheckoutPlan(plan) {
  selectedCheckoutPlan = plan === 'pro' ? 'pro' : 'agency';
  const proCard = document.getElementById('modal-select-pro');
  const agencyCard = document.getElementById('modal-select-agency');
  const checkoutBtn = document.getElementById('stripe-checkout-btn');
  if (proCard && agencyCard) {
    if (selectedCheckoutPlan === 'pro') {
      proCard.className = 'text-left p-3 rounded-xl border-2 border-emerald-600 bg-emerald-50/40 transition';
      agencyCard.className = 'text-left p-3 rounded-xl border-2 border-slate-200 hover:border-emerald-500 transition';
      checkoutBtn.textContent = 'Pay $19 USD via Stripe Checkout';
    } else {
      agencyCard.className = 'text-left p-3 rounded-xl border-2 border-emerald-600 bg-emerald-50/40 transition';
      proCard.className = 'text-left p-3 rounded-xl border-2 border-slate-200 hover:border-emerald-500 transition';
      checkoutBtn.textContent = 'Pay $49 USD via Stripe Checkout';
    }
  }
}

function openProModal(defaultPlan = 'agency') {
  selectCheckoutPlan(defaultPlan);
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
document.getElementById('currency-select').addEventListener('change', (e) => {
  currency = e.target.value;
  localStorage.setItem(STORAGE_CURRENCY_KEY, currency);
  renderResults();
  renderEmbedStudio();
  renderSavedScenarios();
  showToast(`Currency switched to ${currency}`);
});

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
  const query = buildQueryParams(activeCalcId, values, currency !== 'USD' ? { currency } : {});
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
  const res = CALCULATORS[activeCalcId].compute(values, currency);
  scenarios.unshift({
    id: String(Date.now()),
    calcId: activeCalcId,
    currency,
    values: { ...values },
    headline: `${res.primary.label}: ${res.primary.value}`,
    date: new Date().toLocaleDateString(),
  });
  localStorage.setItem(STORAGE_SCENARIOS_KEY, JSON.stringify(scenarios));
  renderSavedScenarios();
  showToast('Scenario saved!');
});

document.getElementById('export-csv-btn').addEventListener('click', exportCsv);

document.getElementById('print-pdf-btn').addEventListener('click', () => {
  updatePrintHeader();
  window.print();
});

['proposal-company-input', 'proposal-client-input'].forEach((id) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('input', () => {
    if (!isPro) {
      el.value = '';
      openProModal();
      showToast('Unlock Pro (S$19) to add branded client headers to PDF & CSV reports!');
      return;
    }
    updatePrintHeader();
  });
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

['embed-brand-input', 'embed-accent-input', 'embed-whitelabel-input', 'embed-cta-text', 'embed-cta-url'].forEach((id) => {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener('input', (e) => {
    if (!isPro) {
      if (e.target.type === 'checkbox') e.target.checked = false;
      else e.target.value = '';
      openProModal(id.includes('cta') ? 'agency' : 'pro');
      return;
    }
    renderEmbedStudio();
  });
});

document.getElementById('nav-upgrade-btn').addEventListener('click', () => openProModal('pro'));
document.getElementById('pricing-upgrade-btn')?.addEventListener('click', () => openProModal('pro'));
document.getElementById('pricing-agency-btn')?.addEventListener('click', () => openProModal('agency'));
document.getElementById('modal-select-pro')?.addEventListener('click', () => selectCheckoutPlan('pro'));
document.getElementById('modal-select-agency')?.addEventListener('click', () => selectCheckoutPlan('agency'));
document.getElementById('close-modal-btn').addEventListener('click', closeProModal);

document.getElementById('activate-key-btn').addEventListener('click', () => {
  const key = document.getElementById('license-key-input').value.trim().toUpperCase();
  if (VALID_LICENSE_KEYS.has(key)) {
    unlockPro();
  } else {
    document.getElementById('modal-status').textContent =
      'Invalid license key. Please check your key or use Stripe Checkout above.';
    document.getElementById('modal-status').classList.add('text-rose-600');
  }
});

document.getElementById('stripe-checkout-btn').addEventListener('click', async () => {
  const btn = document.getElementById('stripe-checkout-btn');
  const statusEl = document.getElementById('modal-status');
  btn.textContent = 'Connecting to Stripe...';
  btn.disabled = true;
  statusEl.classList.remove('text-rose-600');
  try {
    const resp = await fetch('/api/create-checkout-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: selectedCheckoutPlan }),
    });
    const data = await resp.json();
    if (data.url) {
      window.location.href = data.url;
      return;
    }
    throw new Error(data.error || 'Checkout is temporarily unavailable. Please try again.');
  } catch (err) {
    statusEl.textContent = err?.message || 'Unable to start Stripe Checkout right now. Please try again.';
    statusEl.classList.add('text-rose-600');
    selectCheckoutPlan(selectedCheckoutPlan);
    btn.disabled = false;
  }
});

renderAll();
verifyStripeReturn();
