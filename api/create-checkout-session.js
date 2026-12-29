/**
 * Vercel Serverless Function: POST /api/create-checkout-session
 * Creates a $19.00 USD one-time Stripe Checkout session for MarginKit Pro Lifetime Pass.
 * Set STRIPE_SECRET_KEY in Vercel Project Settings -> Environment Variables.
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

  const origin =
    req.headers.origin ||
    (req.headers.host ? `https://${req.headers.host}` : 'https://marginkit.io');

  const params = new URLSearchParams();
  params.set('mode', 'payment');
  params.set('payment_method_types[0]', 'card');
  params.set('success_url', `${origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`);
  params.set('cancel_url', `${origin}/#pricing`);
  params.set('allow_promotion_codes', 'true');

  if (process.env.STRIPE_PRICE_ID) {
    params.set('line_items[0][price]', process.env.STRIPE_PRICE_ID);
    params.set('line_items[0][quantity]', '1');
  } else {
    params.set('line_items[0][price_data][currency]', 'usd');
    params.set('line_items[0][price_data][product_data][name]', 'MarginKit Pro Lifetime Pass');
    params.set(
      'line_items[0][price_data][product_data][description]',
      'White-label embeds, custom brand header & accent color, and unlimited saved scenarios.'
    );
    params.set('line_items[0][price_data][unit_amount]', '1900');
    params.set('line_items[0][quantity]', '1');
  }

  try {
    const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    const data = await stripeRes.json();
    if (!stripeRes.ok) {
      return res.status(stripeRes.status).json({ error: data.error?.message || 'Stripe error' });
    }

    return res.status(200).json({ url: data.url });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to create checkout session' });
  }
}
