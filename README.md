# MarginKit (`marginkit.io`) — Embeddable Profit Calculator Hub

A launch-ready, zero-build Micro-SaaS with **6 high-intent business & creator calculators**, **6 dedicated SEO landing pages**, a **2026 Benchmarks & Guides hub**, **white-label iframe embeds**, and **Stripe Checkout (\$19 one-time Lifetime Pass)**.

## Included Calculators
1. **Freelance Rate & Profit** (`/calculators/freelance-rate.html`)
2. **SaaS Pricing & Margin** (`/calculators/saas-pricing.html`)
3. **Automation & Tool ROI** (`/calculators/automation-roi.html`)
4. **YouTube & AdSense RPM** (`/calculators/youtube-rpm.html`)
5. **Newsletter Sponsorship Rate** (`/calculators/newsletter-sponsorship.html`)
6. **E-Commerce Profit Margin & Breakeven ROAS** (`/calculators/ecommerce-margin.html`)

## Step-by-Step Launch Guide (Vercel + Stripe)

### 1. Deploy to Vercel (Free Hobby Plan works)
- **Option A (GitHub — Recommended):** Create a new GitHub repo, push the contents of `/Users/user/.gemini/antigravity/scratch/marginkit`, then go to [vercel.com/new](https://vercel.com/new) and import the repo. Leave Build Command empty (static site + `api/` serverless functions work automatically).
- **Option B (Vercel CLI):** Once Node.js is installed, run:
  ```bash
  npx vercel --prod
  ```

### 2. Connect Stripe for Real $19 Payments
1. Sign in to [dashboard.stripe.com](https://dashboard.stripe.com) and copy your **Secret Key** (`sk_test_...` for testing, `sk_live_...` for real payouts).
2. In your Vercel project, go to **Settings → Environment Variables** and add:
   - `STRIPE_SECRET_KEY` = your Stripe Secret Key
   - *(Optional)* `STRIPE_PRICE_ID` = a $19 one-time Price ID from Stripe Products (if omitted, `api/create-checkout-session.js` automatically charges **$19.00 USD** for **MarginKit Pro Lifetime Pass**).
3. Redeploy on Vercel. Clicking **Pay $19 via Stripe Checkout** now redirects to Stripe, processes payment, and verifies `session_id` via `/api/verify-session` to unlock Pro automatically!

### 3. Connect Your Domain & Submit to Google Search Console
1. Add `marginkit.io` (or your chosen domain) under **Vercel → Settings → Domains**.
2. Submit `https://marginkit.io/sitemap.xml` in [Google Search Console](https://search.google.com/search-console) to index all 6 SEO calculator pages and `/guides.html`.

### Local Preview Key
When previewing locally without Stripe keys, click **Get Pro — $19** and activate with `MARGINKIT-PRO-2026`.


Live URL: https://marginkit-zeta.vercel.app/


Stripe Checkout: Live
