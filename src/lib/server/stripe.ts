import Stripe from 'stripe';
import { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET } from '$app/env/private';

let client: Stripe | null = null;

/** Card payments for online add-ons are available only when a Stripe key is configured. */
export function stripeEnabled(): boolean {
	return Boolean(STRIPE_SECRET_KEY);
}

export function stripe(): Stripe {
	if (!STRIPE_SECRET_KEY) throw new Error('Stripe is not configured');
	client ??= new Stripe(STRIPE_SECRET_KEY, { appInfo: { name: 'Fairbarn' } });
	return client;
}

export function webhookSecret(): string | undefined {
	return STRIPE_WEBHOOK_SECRET;
}
