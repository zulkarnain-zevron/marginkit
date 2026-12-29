/**
 * MarginKit — Shared Calculator Definitions, Multi-Currency & Pure Calculation Engine
 * Supports 6 niche calculators, 5 currencies (USD, SGD, EUR, GBP, AUD), and 3 business presets each.
 */

export const CURRENCIES = {
  USD: { code: 'USD', symbol: '$', label: 'USD ($)' },
  SGD: { code: 'SGD', symbol: 'S$', label: 'SGD (S$)' },
  EUR: { code: 'EUR', symbol: '€', label: 'EUR (€)' },
  GBP: { code: 'GBP', symbol: '£', label: 'GBP (£)' },
  AUD: { code: 'AUD', symbol: 'A$', label: 'AUD (A$)' },
};

export function formatCurrency(num, currencyCode = 'USD') {
  if (!Number.isFinite(num)) return `${(CURRENCIES[currencyCode] || CURRENCIES.USD).symbol}0`;
  const cur = CURRENCIES[currencyCode] || CURRENCIES.USD;
  const rounded = Math.abs(num) >= 100 ? Math.round(num) : Number(num.toFixed(2));
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: Math.abs(rounded) >= 100 || Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: Math.abs(rounded) >= 100 ? 0 : 2,
  }).format(Math.abs(rounded));
  return `${rounded < 0 ? '-' : ''}${cur.symbol}${formatted}`;
}

export const CALCULATORS = {
  freelance: {
    id: 'freelance',
    slug: 'freelance-rate',
    category: 'Business & SaaS',
    name: 'Freelance Rate & Profit',
    shortName: 'Freelance Rate',
    badge: 'For Consultants & Creators',
    description:
      'Calculate your true minimum hourly rate, day rate, and project floor after taxes, overhead, and non-billable admin time.',
    presets: [
      { name: 'Solo Designer', values: { targetIncome: 75000, weeklyHours: 38, billablePct: 65, vacationWeeks: 4, taxRate: 25, monthlyOverhead: 350 } },
      { name: 'Senior Developer', values: { targetIncome: 140000, weeklyHours: 40, billablePct: 70, vacationWeeks: 4, taxRate: 30, monthlyOverhead: 550 } },
      { name: 'Fractional Exec', values: { targetIncome: 220000, weeklyHours: 35, billablePct: 60, vacationWeeks: 6, taxRate: 32, monthlyOverhead: 900 } },
    ],
    inputs: [
      { key: 'targetIncome', label: 'Target Annual Take-Home', type: 'number', min: 10000, max: 1000000, step: 1000, defaultValue: 95000 },
      { key: 'weeklyHours', label: 'Total Work Hours / Week', type: 'range', min: 10, max: 70, step: 1, defaultValue: 40, suffix: ' hrs' },
      { key: 'billablePct', label: 'Billable Utilization (%)', type: 'range', min: 20, max: 95, step: 5, defaultValue: 65, suffix: '%', hint: 'Remaining time goes to sales, admin & learning' },
      { key: 'vacationWeeks', label: 'Vacation & Sick Weeks / Year', type: 'range', min: 0, max: 16, step: 1, defaultValue: 4, suffix: ' wks' },
      { key: 'taxRate', label: 'Effective Tax Rate (%)', type: 'range', min: 5, max: 55, step: 1, defaultValue: 28, suffix: '%' },
      { key: 'monthlyOverhead', label: 'Monthly Overhead', type: 'number', min: 0, max: 20000, step: 50, defaultValue: 450, hint: 'Software, insurance, coworking, gear' },
    ],
    compute(vals, cur = 'USD') {
      const targetIncome = Math.max(0, Number(vals.targetIncome) || 0);
      const weeklyHours = Math.max(1, Number(vals.weeklyHours) || 1);
      const billablePct = Math.min(100, Math.max(5, Number(vals.billablePct) || 65)) / 100;
      const vacationWeeks = Math.min(50, Math.max(0, Number(vals.vacationWeeks) || 0));
      const taxRate = Math.min(80, Math.max(0, Number(vals.taxRate) || 0)) / 100;
      const monthlyOverhead = Math.max(0, Number(vals.monthlyOverhead) || 0);

      const workingWeeks = Math.max(1, 52 - vacationWeeks);
      const billableHoursPerYear = workingWeeks * weeklyHours * billablePct;
      const annualOverhead = monthlyOverhead * 12;

      const preTaxProfitNeeded = targetIncome / Math.max(0.1, 1 - taxRate);
      const annualGrossTarget = preTaxProfitNeeded + annualOverhead;
      const estimatedTaxes = preTaxProfitNeeded - targetIncome;

      const hourlyRate = annualGrossTarget / Math.max(1, billableHoursPerYear);
      const dayRate = hourlyRate * 8;
      const projectFloor = dayRate * 3;

      return {
        primary: {
          label: 'Recommended Hourly Rate',
          value: formatCurrency(hourlyRate, cur),
          subtext: `${Math.round(billableHoursPerYear).toLocaleString()} billable hrs/yr across ${workingWeeks} wks`,
        },
        metrics: [
          { label: 'Day Rate (8 hrs)', value: formatCurrency(dayRate, cur) },
          { label: '3-Day Project Floor', value: formatCurrency(projectFloor, cur) },
          { label: 'Annual Gross Target', value: formatCurrency(annualGrossTarget, cur) },
          { label: 'Annual Tax Reserve', value: formatCurrency(estimatedTaxes, cur) },
        ],
        breakdown: [
          { label: 'Net Take-Home', amount: targetIncome, color: 'bg-emerald-500' },
          { label: 'Tax Reserve', amount: estimatedTaxes, color: 'bg-amber-500' },
          { label: 'Business Overhead', amount: annualOverhead, color: 'bg-slate-400' },
        ],
        insight:
          hourlyRate > 150
            ? 'Strong positioning: package your day rate into fixed-scope retainers to eliminate hourly billing friction.'
            : 'Tip: Increasing billable utilization by 10% or trimming unused subscriptions lowers your required rate immediately.',
      };
    },
  },

  saas: {
    id: 'saas',
    slug: 'saas-pricing',
    category: 'Business & SaaS',
    name: 'SaaS Pricing & Margin',
    shortName: 'SaaS Pricing',
    badge: 'For Indie Hackers & AI Apps',
    description:
      'Model unit economics, AI/infra costs, Stripe fees, and churn to set profitable Starter, Pro, and Team tiers.',
    presets: [
      { name: 'Lean Micro-SaaS', values: { infraCost: 1.0, supportCost: 0.5, targetMargin: 85, monthlyChurn: 4, targetMrr: 5000 } },
      { name: 'AI Wrapper App', values: { infraCost: 6.5, supportCost: 1.5, targetMargin: 72, monthlyChurn: 7, targetMrr: 10000 } },
      { name: 'B2B Team SaaS', values: { infraCost: 8.0, supportCost: 5.0, targetMargin: 80, monthlyChurn: 2.5, targetMrr: 25000 } },
    ],
    inputs: [
      { key: 'infraCost', label: 'Infra & AI Cost / Active User (per mo)', type: 'number', min: 0, max: 500, step: 0.5, defaultValue: 3.5, hint: 'LLM tokens, hosting, database, third-party APIs' },
      { key: 'supportCost', label: 'Support & Ops Cost / User (per mo)', type: 'number', min: 0, max: 200, step: 0.5, defaultValue: 1.5 },
      { key: 'targetMargin', label: 'Target Gross Margin (%)', type: 'range', min: 30, max: 95, step: 1, defaultValue: 80, suffix: '%' },
      { key: 'monthlyChurn', label: 'Expected Monthly Churn (%)', type: 'range', min: 1, max: 25, step: 0.5, defaultValue: 5, suffix: '%' },
      { key: 'targetMrr', label: 'Monthly Revenue Goal (MRR)', type: 'number', min: 500, max: 500000, step: 500, defaultValue: 5000 },
    ],
    compute(vals, cur = 'USD') {
      const infraCost = Math.max(0, Number(vals.infraCost) || 0);
      const supportCost = Math.max(0, Number(vals.supportCost) || 0);
      const targetMargin = Math.min(96, Math.max(10, Number(vals.targetMargin) || 80)) / 100;
      const monthlyChurn = Math.max(0.5, Number(vals.monthlyChurn) || 5) / 100;
      const targetMrr = Math.max(100, Number(vals.targetMrr) || 5000);

      const stripePct = 0.029;
      const stripeFixed = 0.3;
      const directCost = infraCost + supportCost + stripeFixed;

      const denominator = Math.max(0.05, 1 - stripePct - targetMargin);
      const recommendedPro = Math.max(9, Math.ceil(directCost / denominator));
      const starterPrice = Math.max(5, Math.round(recommendedPro * 0.55));
      const teamPrice = Math.round(recommendedPro * 2.4);

      const breakevenPrice = (infraCost + supportCost + stripeFixed) / (1 - stripePct);
      const proNetProfitPerUser = recommendedPro * (1 - stripePct) - (infraCost + supportCost + stripeFixed);
      const actualMarginPct = (proNetProfitPerUser / recommendedPro) * 100;
      const ltv = proNetProfitPerUser * (1 / monthlyChurn);
      const customersNeeded = Math.ceil(targetMrr / recommendedPro);

      return {
        primary: {
          label: 'Recommended Pro Tier Price',
          value: `${formatCurrency(recommendedPro, cur)}/mo`,
          subtext: `${customersNeeded.toLocaleString()} paying users needed for ${formatCurrency(targetMrr, cur)} MRR`,
        },
        metrics: [
          { label: 'Starter Tier (Anchor)', value: `${formatCurrency(starterPrice, cur)}/mo` },
          { label: 'Team Tier (2.4x)', value: `${formatCurrency(teamPrice, cur)}/mo` },
          { label: 'Customer LTV (Net)', value: formatCurrency(ltv, cur) },
          { label: 'Actual Gross Margin', value: `${actualMarginPct.toFixed(1)}%` },
        ],
        breakdown: [
          { label: 'Net Margin / User', amount: Math.max(0, proNetProfitPerUser), color: 'bg-indigo-500' },
          { label: 'Infra & AI Cost', amount: infraCost, color: 'bg-rose-500' },
          { label: 'Support & Stripe Fees', amount: supportCost + stripeFixed + recommendedPro * stripePct, color: 'bg-amber-500' },
        ],
        insight:
          breakevenPrice > recommendedPro * 0.5
            ? 'Watch your AI/infra cost: consider usage caps or annual plans to protect cash flow.'
            : `Healthy SaaS economics! Each Pro subscriber generates ~${formatCurrency(ltv, cur)} in net lifetime profit.`,
      };
    },
  },

  roi: {
    id: 'roi',
    slug: 'automation-roi',
    category: 'Business & SaaS',
    name: 'Automation & Tool ROI',
    shortName: 'Automation ROI',
    badge: 'For Agencies & B2B Buyers',
    description:
      'Prove the exact payback period, hours saved, and 12-month net return of any software tool or workflow automation.',
    presets: [
      { name: 'Solo Zapier / AI Flow', values: { monthlyCost: 49, setupFee: 0, hoursSavedPerWeek: 5, hourlyValue: 60, extraMonthlyRevenue: 200 } },
      { name: 'SME Ops Automation', values: { monthlyCost: 199, setupFee: 1500, hoursSavedPerWeek: 15, hourlyValue: 55, extraMonthlyRevenue: 1200 } },
      { name: 'Agency Retainer Pitch', values: { monthlyCost: 1500, setupFee: 2500, hoursSavedPerWeek: 25, hourlyValue: 80, extraMonthlyRevenue: 3500 } },
    ],
    inputs: [
      { key: 'monthlyCost', label: 'Tool / Retainer Cost (per mo)', type: 'number', min: 0, max: 50000, step: 10, defaultValue: 99 },
      { key: 'setupFee', label: 'One-Time Setup Cost', type: 'number', min: 0, max: 100000, step: 50, defaultValue: 250 },
      { key: 'hoursSavedPerWeek', label: 'Hours Saved / Week', type: 'range', min: 0, max: 80, step: 1, defaultValue: 8, suffix: ' hrs' },
      { key: 'hourlyValue', label: 'Team Hourly Value (per hr)', type: 'number', min: 10, max: 500, step: 5, defaultValue: 65 },
      { key: 'extraMonthlyRevenue', label: 'Extra Monthly Revenue Generated', type: 'number', min: 0, max: 100000, step: 100, defaultValue: 400, hint: 'From faster follow-ups, higher conversion, etc.' },
    ],
    compute(vals, cur = 'USD') {
      const monthlyCost = Math.max(0, Number(vals.monthlyCost) || 0);
      const setupFee = Math.max(0, Number(vals.setupFee) || 0);
      const hoursSavedPerWeek = Math.max(0, Number(vals.hoursSavedPerWeek) || 0);
      const hourlyValue = Math.max(0, Number(vals.hourlyValue) || 0);
      const extraMonthlyRevenue = Math.max(0, Number(vals.extraMonthlyRevenue) || 0);

      const monthlyTimeSavings = hoursSavedPerWeek * 4.33 * hourlyValue;
      const grossMonthlyBenefit = monthlyTimeSavings + extraMonthlyRevenue;
      const netMonthlyGain = grossMonthlyBenefit - monthlyCost;

      const annualCost = monthlyCost * 12 + setupFee;
      const annualBenefit = grossMonthlyBenefit * 12;
      const annualNetGain = annualBenefit - annualCost;
      const roiPct = annualCost > 0 ? (annualNetGain / annualCost) * 100 : 0;

      const paybackMonths = netMonthlyGain > 0 ? (setupFee + monthlyCost) / netMonthlyGain : Infinity;
      const paybackText =
        paybackMonths === Infinity
          ? 'No payback'
          : paybackMonths < 1
          ? `${Math.max(1, Math.round(paybackMonths * 30))} days`
          : `${paybackMonths.toFixed(1)} mos`;

      return {
        primary: {
          label: '12-Month Net ROI',
          value: `${Math.round(roiPct).toLocaleString()}%`,
          subtext: `Payback period: ${paybackText} • ${Math.round(hoursSavedPerWeek * 52)} hrs saved/yr`,
        },
        metrics: [
          { label: 'Monthly Time Value', value: formatCurrency(monthlyTimeSavings, cur) },
          { label: 'Net Monthly Gain', value: formatCurrency(netMonthlyGain, cur) },
          { label: '12-Month Net Profit', value: formatCurrency(annualNetGain, cur) },
          { label: 'Payback Period', value: paybackText },
        ],
        breakdown: [
          { label: 'Time Savings (Yr)', amount: monthlyTimeSavings * 12, color: 'bg-emerald-500' },
          { label: 'Extra Revenue (Yr)', amount: extraMonthlyRevenue * 12, color: 'bg-sky-500' },
          { label: 'Total Cost (Yr)', amount: annualCost, color: 'bg-rose-400' },
        ],
        insight:
          netMonthlyGain > 0
            ? `Strong business case: pays for itself in ${paybackText} and frees up ${Math.round(hoursSavedPerWeek * 52)} hours/year.`
            : 'Currently negative monthly ROI — increase hours saved or lower recurring tool spend to break even.',
      };
    },
  },

  youtube: {
    id: 'youtube',
    slug: 'youtube-rpm',
    category: 'Creator Economy',
    name: 'YouTube & AdSense RPM',
    shortName: 'YouTube RPM',
    badge: 'For Video Creators & Media',
    description:
      'Estimate monthly and annual YouTube income across long-form RPM, Shorts views, and affiliate/sponsor uplift.',
    presets: [
      { name: 'Gaming / Vlog', values: { monthlyViews: 250000, longFormRpm: 3.5, shortsViews: 800000, sponsorUpliftPct: 20, productionCost: 200 } },
      { name: 'Tech & AI Channel', values: { monthlyViews: 150000, longFormRpm: 10.5, shortsViews: 200000, sponsorUpliftPct: 50, productionCost: 450 } },
      { name: 'Finance / B2B', values: { monthlyViews: 100000, longFormRpm: 19.0, shortsViews: 100000, sponsorUpliftPct: 80, productionCost: 600 } },
    ],
    inputs: [
      { key: 'monthlyViews', label: 'Monthly Long-Form Views', type: 'number', min: 1000, max: 50000000, step: 5000, defaultValue: 150000 },
      { key: 'longFormRpm', label: 'Long-Form RPM (per 1K views)', type: 'range', min: 1, max: 35, step: 0.5, defaultValue: 8.5, suffix: ' /1K', hint: 'Entertainment ~3, Tech ~9, Finance/SaaS ~18+' },
      { key: 'shortsViews', label: 'Monthly Shorts Views', type: 'number', min: 0, max: 100000000, step: 10000, defaultValue: 300000 },
      { key: 'sponsorUpliftPct', label: 'Sponsor & Affiliate Uplift (%)', type: 'range', min: 0, max: 200, step: 5, defaultValue: 40, suffix: '%', hint: 'Extra income beyond AdSense (brand deals, affiliates)' },
      { key: 'productionCost', label: 'Monthly Production Cost', type: 'number', min: 0, max: 50000, step: 50, defaultValue: 350, hint: 'Editing, thumbnails, music, software' },
    ],
    compute(vals, cur = 'USD') {
      const monthlyViews = Math.max(0, Number(vals.monthlyViews) || 0);
      const longFormRpm = Math.max(0.1, Number(vals.longFormRpm) || 8.5);
      const shortsViews = Math.max(0, Number(vals.shortsViews) || 0);
      const sponsorUpliftPct = Math.max(0, Number(vals.sponsorUpliftPct) || 0) / 100;
      const productionCost = Math.max(0, Number(vals.productionCost) || 0);

      const longFormAdSense = (monthlyViews / 1000) * longFormRpm;
      const shortsAdSense = (shortsViews / 1000) * 0.06;
      const totalAdSense = longFormAdSense + shortsAdSense;
      const sponsorIncome = totalAdSense * sponsorUpliftPct;
      const grossMonthly = totalAdSense + sponsorIncome;
      const netMonthly = grossMonthly - productionCost;
      const annualNet = netMonthly * 12;

      const blendedRpmPer1kLong = longFormRpm * (1 + sponsorUpliftPct);
      const viewsFor5k = Math.ceil((5000 / Math.max(0.1, blendedRpmPer1kLong)) * 1000);

      return {
        primary: {
          label: 'Estimated Net Monthly Income',
          value: formatCurrency(netMonthly, cur),
          subtext: `${formatCurrency(annualNet, cur)}/yr net • ${viewsFor5k.toLocaleString()} long-form views for 5K/mo`,
        },
        metrics: [
          { label: 'Long-Form AdSense', value: formatCurrency(longFormAdSense, cur) },
          { label: 'Shorts AdSense', value: formatCurrency(shortsAdSense, cur) },
          { label: 'Sponsors & Affiliates', value: formatCurrency(sponsorIncome, cur) },
          { label: 'Annual Net Profit', value: formatCurrency(annualNet, cur) },
        ],
        breakdown: [
          { label: 'AdSense Revenue', amount: totalAdSense, color: 'bg-rose-500' },
          { label: 'Sponsors & Affiliates', amount: sponsorIncome, color: 'bg-indigo-500' },
          { label: 'Production Costs', amount: productionCost, color: 'bg-slate-400' },
        ],
        insight:
          longFormRpm < 6
            ? 'Low RPM niche — pairing videos with high-ticket affiliates or digital products can 2x your revenue per view.'
            : 'High-RPM niche! Focus on 8+ minute search-driven videos to compound evergreen passive AdSense revenue.',
      };
    },
  },

  newsletter: {
    id: 'newsletter',
    slug: 'newsletter-sponsorship',
    category: 'Creator Economy',
    name: 'Newsletter Sponsorship Rate',
    shortName: 'Newsletter Rate',
    badge: 'For Writers & Substack/Beehiiv',
    description:
      'Price your primary newsletter ad slots accurately based on active opens, niche CPM, send frequency, and fill rate.',
    presets: [
      { name: 'Growing Niche (5K)', values: { subscribers: 5000, openRate: 48, nicheCpm: 45, issuesPerMonth: 4, fillRate: 60 } },
      { name: 'Tech / AI Digest (25K)', values: { subscribers: 25000, openRate: 44, nicheCpm: 55, issuesPerMonth: 8, fillRate: 80 } },
      { name: 'B2B Executive (50K)', values: { subscribers: 50000, openRate: 42, nicheCpm: 85, issuesPerMonth: 4, fillRate: 85 } },
    ],
    inputs: [
      { key: 'subscribers', label: 'Total Subscribers', type: 'number', min: 500, max: 2000000, step: 500, defaultValue: 15000 },
      { key: 'openRate', label: 'Average Open Rate (%)', type: 'range', min: 15, max: 75, step: 1, defaultValue: 44, suffix: '%' },
      { key: 'nicheCpm', label: 'Niche CPM (per 1K opens)', type: 'range', min: 15, max: 120, step: 5, defaultValue: 45, suffix: ' CPM', hint: 'General ~25, Tech/SaaS ~50, Finance/B2B ~80+' },
      { key: 'issuesPerMonth', label: 'Sponsored Issues / Month', type: 'range', min: 1, max: 20, step: 1, defaultValue: 4, suffix: ' sends' },
      { key: 'fillRate', label: 'Expected Sponsor Fill Rate (%)', type: 'range', min: 20, max: 100, step: 5, defaultValue: 75, suffix: '%' },
    ],
    compute(vals, cur = 'USD') {
      const subscribers = Math.max(100, Number(vals.subscribers) || 15000);
      const openRate = Math.min(95, Math.max(5, Number(vals.openRate) || 44)) / 100;
      const nicheCpm = Math.max(5, Number(vals.nicheCpm) || 45);
      const issuesPerMonth = Math.max(1, Number(vals.issuesPerMonth) || 4);
      const fillRate = Math.min(100, Math.max(10, Number(vals.fillRate) || 75)) / 100;

      const avgOpens = Math.round(subscribers * openRate);
      const primarySlotRate = Math.round((avgOpens / 1000) * nicheCpm);
      const secondarySlotRate = Math.round(primarySlotRate * 0.45);
      const monthlyRevenue = (primarySlotRate + secondarySlotRate * 0.6) * issuesPerMonth * fillRate;
      const annualRevenue = monthlyRevenue * 12;

      return {
        primary: {
          label: 'Recommended Primary Slot Rate',
          value: `${formatCurrency(primarySlotRate, cur)}/issue`,
          subtext: `Based on ${avgOpens.toLocaleString()} avg opens/send at ${nicheCpm} CPM`,
        },
        metrics: [
          { label: 'Secondary / Classified Slot', value: `${formatCurrency(secondarySlotRate, cur)}/issue` },
          { label: 'Est. Monthly Sponsor Rev', value: formatCurrency(monthlyRevenue, cur) },
          { label: 'Est. Annual Sponsor Rev', value: formatCurrency(annualRevenue, cur) },
          { label: '4-Issue Bundle (10% Off)', value: formatCurrency(primarySlotRate * 4 * 0.9, cur) },
        ],
        breakdown: [
          { label: 'Primary Slots (Mo)', amount: primarySlotRate * issuesPerMonth * fillRate, color: 'bg-indigo-500' },
          { label: 'Secondary Slots (Mo)', amount: secondarySlotRate * 0.6 * issuesPerMonth * fillRate, color: 'bg-emerald-500' },
          { label: 'Unfilled Inventory', amount: primarySlotRate * issuesPerMonth * (1 - fillRate), color: 'bg-slate-300' },
        ],
        insight:
          openRate >= 0.4
            ? 'Top-quartile open rate! Pitch 4-issue sponsor bundles at 10% off to lock in predictable recurring revenue.'
            : 'Prune inactive subscribers every 90 days to lift your open rate above 40% and command higher B2B CPMs.',
      };
    },
  },

  ecommerce: {
    id: 'ecommerce',
    slug: 'ecommerce-margin',
    category: 'E-Commerce',
    name: 'E-Commerce Profit Margin',
    shortName: 'E-Com Margin',
    badge: 'For Shopify & DTC Brands',
    description:
      'Calculate true net profit per order, breakeven ROAS, and monthly volume needed after COGS, shipping, ads, and fees.',
    presets: [
      { name: 'Dropshipping Store', values: { sellingPrice: 39, cogs: 11, shippingCost: 5.5, adCpa: 13, platformFeePct: 3.5, monthlyGoal: 5000 } },
      { name: 'Branded DTC Store', values: { sellingPrice: 68, cogs: 14, shippingCost: 7.5, adCpa: 18, platformFeePct: 3.0, monthlyGoal: 10000 } },
      { name: 'Digital Product', values: { sellingPrice: 29, cogs: 0, shippingCost: 0, adCpa: 7, platformFeePct: 3.5, monthlyGoal: 5000 } },
    ],
    inputs: [
      { key: 'sellingPrice', label: 'Product Selling Price', type: 'number', min: 5, max: 5000, step: 1, defaultValue: 49 },
      { key: 'cogs', label: 'Product Cost / COGS', type: 'number', min: 0, max: 3000, step: 0.5, defaultValue: 12 },
      { key: 'shippingCost', label: 'Shipping & Packaging', type: 'number', min: 0, max: 200, step: 0.5, defaultValue: 6.5 },
      { key: 'adCpa', label: 'Ad Spend / Customer Acquisition (CPA)', type: 'number', min: 0, max: 500, step: 1, defaultValue: 14 },
      { key: 'platformFeePct', label: 'Payment & Platform Fee (%)', type: 'range', min: 1, max: 20, step: 0.5, defaultValue: 3.5, suffix: '%', hint: 'Shopify / Stripe (~2.9% + 0.30) or Amazon (~15%)' },
      { key: 'monthlyGoal', label: 'Monthly Net Profit Goal', type: 'number', min: 500, max: 250000, step: 500, defaultValue: 5000 },
    ],
    compute(vals, cur = 'USD') {
      const sellingPrice = Math.max(1, Number(vals.sellingPrice) || 49);
      const cogs = Math.max(0, Number(vals.cogs) || 0);
      const shippingCost = Math.max(0, Number(vals.shippingCost) || 0);
      const adCpa = Math.max(0, Number(vals.adCpa) || 0);
      const platformFeePct = Math.max(0, Number(vals.platformFeePct) || 3.5) / 100;
      const monthlyGoal = Math.max(100, Number(vals.monthlyGoal) || 5000);

      const platformFees = sellingPrice * platformFeePct + 0.3;
      const profitBeforeAds = sellingPrice - cogs - shippingCost - platformFees;
      const netProfitPerOrder = profitBeforeAds - adCpa;
      const netMarginPct = (netProfitPerOrder / sellingPrice) * 100;
      const breakevenRoas = profitBeforeAds > 0 ? sellingPrice / profitBeforeAds : Infinity;
      const ordersNeeded = netProfitPerOrder > 0 ? Math.ceil(monthlyGoal / netProfitPerOrder) : Infinity;

      return {
        primary: {
          label: 'Net Profit Per Order',
          value: formatCurrency(netProfitPerOrder, cur),
          subtext:
            netProfitPerOrder > 0
              ? `${netMarginPct.toFixed(1)}% net margin • ${ordersNeeded.toLocaleString()} orders/mo for ${formatCurrency(monthlyGoal, cur)} profit`
              : 'Currently losing money per order — raise AOV or lower CPA',
        },
        metrics: [
          { label: 'Net Profit Margin', value: `${netMarginPct.toFixed(1)}%` },
          { label: 'Breakeven ROAS', value: breakevenRoas === Infinity ? 'N/A' : `${breakevenRoas.toFixed(2)}x` },
          { label: 'Margin Before Ads', value: formatCurrency(profitBeforeAds, cur) },
          { label: 'Payment / Platform Fee', value: formatCurrency(platformFees, cur) },
        ],
        breakdown: [
          { label: 'Net Profit', amount: Math.max(0, netProfitPerOrder), color: 'bg-emerald-500' },
          { label: 'COGS & Shipping', amount: cogs + shippingCost, color: 'bg-slate-400' },
          { label: 'Ad CPA & Fees', amount: adCpa + platformFees, color: 'bg-rose-500' },
        ],
        insight:
          netMarginPct >= 25
            ? `Strong ${netMarginPct.toFixed(0)}% unit margin! Any campaign beating ${breakevenRoas.toFixed(2)}x ROAS is immediately profitable.`
            : 'Margins are tight under 25% — add order bumps or 2-pack bundles to lift AOV without increasing ad CPA.',
      };
    },
  },
};

export function getDefaultValues(calcId) {
  const calc = CALCULATORS[calcId] || CALCULATORS.freelance;
  const values = {};
  for (const input of calc.inputs) {
    values[input.key] = input.defaultValue;
  }
  return values;
}

export function parseValuesFromSearch(calcId, searchParams) {
  const calc = CALCULATORS[calcId] || CALCULATORS.freelance;
  const values = getDefaultValues(calc.id);
  for (const input of calc.inputs) {
    const raw = searchParams.get(input.key);
    if (raw !== null && raw !== '' && !Number.isNaN(Number(raw))) {
      values[input.key] = Number(raw);
    }
  }
  return values;
}

export function buildQueryParams(calcId, values, extra = {}) {
  const params = new URLSearchParams();
  params.set('calc', calcId);
  for (const [k, v] of Object.entries(values)) {
    params.set(k, String(v));
  }
  for (const [k, v] of Object.entries(extra)) {
    if (v !== undefined && v !== null && v !== '') {
      params.set(k, String(v));
    }
  }
  return params.toString();
}
