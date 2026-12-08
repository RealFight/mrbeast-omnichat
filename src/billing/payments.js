import { PRICING_PLANS, getTodayKey } from '../store/usersStore.js';

/**
 * Payment adapter supporting live Stripe Checkout when STRIPE_SECRET_KEY is configured,
 * or clearly labeled Sandbox Test Checkout when Stripe keys are not yet configured.
 */
export async function createCheckout({ user, plan, origin, env = process.env }) {
  const cleanPlan = plan === 'creator_monthly' ? 'creator_monthly' : 'same_day_pass';
  const stripeKey = env.STRIPE_SECRET_KEY;

  if (!stripeKey) {
    return {
      mode: 'sandbox',
      plan: cleanPlan,
      amountUsd:
        cleanPlan === 'creator_monthly'
          ? PRICING_PLANS.CREATOR_MONTHLY_PRICE_USD
          : PRICING_PLANS.SAME_DAY_PASS_PRICE_USD,
      description:
        cleanPlan === 'creator_monthly'
          ? 'Creator Plan ($25/month • 50 chats/day + full channel intelligence)'
          : 'Same-Day Chat Continuation Pass ($2.99 • unlimited chats for today)'
    };
  }

  const params = new URLSearchParams();
  params.set('success_url', `${origin}/?stripe_session_id={CHECKOUT_SESSION_ID}`);
  params.set('cancel_url', `${origin}/?checkout=cancelled`);
  params.set('customer_email', user.email);
  params.set('metadata[userId]', user.id);
  params.set('metadata[plan]', cleanPlan);
  params.set('metadata[todayKey]', getTodayKey());

  if (cleanPlan === 'creator_monthly') {
    params.set('mode', 'subscription');
    params.set('line_items[0][quantity]', '1');
    params.set('line_items[0][price_data][currency]', 'usd');
    params.set('line_items[0][price_data][unit_amount]', String(PRICING_PLANS.CREATOR_MONTHLY_PRICE_USD * 100));
    params.set('line_items[0][price_data][recurring][interval]', 'month');
    params.set('line_items[0][price_data][product_data][name]', 'Mr. Beast Bot — Creator Subscription');
  } else {
    params.set('mode', 'payment');
    params.set('line_items[0][quantity]', '1');
    params.set('line_items[0][price_data][currency]', 'usd');
    params.set('line_items[0][price_data][unit_amount]', String(Math.round(PRICING_PLANS.SAME_DAY_PASS_PRICE_USD * 100)));
    params.set('line_items[0][price_data][product_data][name]', 'Mr. Beast Bot — Same-Day Unlimited Chat Pass');
  }

  const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      'Content-Type': 'application/x-www-form-urlencoded'
    },
    body: params.toString(),
    signal: AbortSignal.timeout(15000)
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Stripe error (${res.status}): ${errText.slice(0, 200)}`);
  }

  const session = await res.json();
  return {
    mode: 'stripe',
    plan: cleanPlan,
    sessionId: session.id,
    checkoutUrl: session.url
  };
}

export async function verifyStripeCheckoutSession(sessionId, env = process.env) {
  const stripeKey = env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    throw new Error('Stripe is not configured.');
  }

  const res = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      headers: { Authorization: `Bearer ${stripeKey}` },
      signal: AbortSignal.timeout(15000)
    }
  );
  if (!res.ok) {
    throw new Error(`Unable to verify Stripe session (${res.status}).`);
  }
  const session = await res.json();
  const isPaid = session.payment_status === 'paid' || session.status === 'complete';
  if (!isPaid) {
    throw new Error('Payment has not completed yet.');
  }
  return {
    userId: session.metadata?.userId || null,
    plan: session.metadata?.plan || 'same_day_pass',
    todayKey: session.metadata?.todayKey || getTodayKey(),
    reference: session.id
  };
}
