/**
 * Vercel Serverless Function: POST /api/create-checkout-session
 * Supports global USD pricing ($19 Pro Pass / $49 Agency & Commercial Pass)
 * with automatic SGD fallback if USD payment methods are still activating.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    return res.status(500).json({
      error: 'STRIPE_SECRET_KEY is not configured in Vercel Environment Variables.',
    });
  }

  let body = {};
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  } catch {
    body = {};
  }

  const plan = body.plan === 'agency' ? 'agency' : 'pro';
  const origin =
    req.headers.origin ||
    (req.headers.host ? `https://${req.headers.host}` : 'https://marginkit.io');

  const tiers = {
    pro: {
      name: 'MarginKit Pro Lifetime Pass',
      description: 'White-label embeds (1 brand), custom colors, and unlimited saved scenarios.',
      usdCents: '1900',
      sgdCents: '2500',
    },
    agency: {
      name: 'MarginKit Agency & Commercial Pass',
      description:
        'Unlimited client PDF/CSV proposal branding, lead-capture CTA buttons in embeds, and multi-client commercial white-label license.',
      usdCents: '4900',
      sgdCents: '6500',
    },
  };

  const selected = tiers[plan];

  async function createSession(currency, unitAmount) {
    const params = new URLSearchParams();
    params.set('mode', 'payment');
    params.set(
      'success_url',
      `${origin}/?checkout=success&plan=${plan}&session_id={CHECKOUT_SESSION_ID}`
    );
    params.set('cancel_url', `${origin}/#pricing`);
    params.set('allow_promotion_codes', 'true');
    params.set('line_items[0][price_data][currency]', currency);
    params.set('line_items[0][price_data][product_data][name]', selected.name);
    params.set('line_items[0][price_data][product_data][description]', selected.description);
    params.set('line_items[0][price_data][unit_amount]', unitAmount);
    params.set('line_items[0][quantity]', '1');

    const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });
    const data = await stripeRes.json();
    return { ok: stripeRes.ok, status: stripeRes.status, data };
  }

  try {
    // 1. Try global USD checkout first ($19 / $49 USD)
    let attempt = await createSession('usd', selected.usdCents);

    // 2. Automatic fallback to SGD if account's USD payment methods aren't active yet
    if (
      !attempt.ok &&
      attempt.data?.error?.message?.toLowerCase().includes('payment method')
    ) {
      attempt = await createSession('sgd', selected.sgdCents);
    }

    if (!attempt.ok) {
      return res
        .status(attempt.status)
        .json({ error: attempt.data?.error?.message || 'Stripe error' });
    }

    return res.status(200).json({ url: attempt.data.url });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to create checkout session' });
  }
}
