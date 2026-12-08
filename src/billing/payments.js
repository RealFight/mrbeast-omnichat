import { PRICING_PLANS } from '../store/usersStore.js';

/**
 * Payment adapter supporting live Stripe Checkout when STRIPE_SECRET_KEY is configured,
 * or clearly labeled Sandbox Test Checkout when Stripe keys are not yet configured.
 */
export async function createCheckout({ user, plan, origin, env = process.env }) {
  const cleanPlan = plan === 'pro' ? 'pro' : 'basic';
  const amountUsd =
    cleanPlan === 'pro'
      ? PRICING_PLANS.PRO_MONTHLY_PRICE_USD
      : PRICING_PLANS.BASIC_MONTHLY_PRICE_USD;
  const stripeKey = env.STRIPE_SECRET_KEY;

  if (!stripeKey) {
    return {
      mode: 'sandbox',
      plan: cleanPlan,
      amountUsd,
      description:
        cleanPlan === 'pro'
          ? `Pro Tier ($${PRICING_PLANS.PRO_MONTHLY_PRICE_USD}/month • Unlimited chats + full Creator Intelligence)`
          : `Basic Tier ($${PRICING_PLANS.BASIC_MONTHLY_PRICE_USD}/month • ${PRICING_PLANS.BASIC_DAILY_CHAT_LIMIT} chats/day)`
    };
  }

  const params = new URLSearchParams();
  params.set('success_url', `${origin}/?stripe_session_id={CHECKOUT_SESSION_ID}`);
  params.set('cancel_url', `${origin}/?checkout=cancelled`);
  params.set('customer_email', user.email);
  params.set('metadata[userId]', user.id);
  params.set('metadata[plan]', cleanPlan);
  params.set('mode', 'subscription');
  params.set('line_items[0][quantity]', '1');
  params.set('line_items[0][price_data][currency]', 'usd');
  params.set('line_items[0][price_data][unit_amount]', String(amountUsd * 100));
  params.set('line_items[0][price_data][recurring][interval]', 'month');
  params.set(
    'line_items[0][price_data][product_data][name]',
    cleanPlan === 'pro'
      ? 'Mr. Beast Bot — Pro Tier ($45/mo)'
      : 'Mr. Beast Bot — Basic Tier ($25/mo)'
  );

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
    plan: session.metadata?.plan === 'pro' ? 'pro' : 'basic',
    reference: session.id
  };
}
