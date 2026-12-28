/**
 * Vercel Serverless Function: GET /api/verify-session?session_id=cs_...
 * Confirms a Stripe Checkout Session was paid before unlocking Pro in the browser.
 */
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  const sessionId = req.query?.session_id;

  if (!secretKey || !sessionId) {
    return res.status(400).json({ paid: false, error: 'Missing configuration or session_id' });
  }

  try {
    const stripeRes = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      {
        headers: { Authorization: `Bearer ${secretKey}` },
      }
    );

    const session = await stripeRes.json();
    if (!stripeRes.ok) {
      return res.status(stripeRes.status).json({ paid: false, error: session.error?.message });
    }

    return res.status(200).json({
      paid: session.payment_status === 'paid',
      customer_email: session.customer_details?.email || null,
    });
  } catch (err) {
    return res.status(500).json({ paid: false, error: err.message });
  }
}
