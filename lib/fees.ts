// Late-reschedule / late-cancellation fee (policy updated Dec 28, 2026).
// Change it here and the admin button, Stripe charge and emails all follow.
export const RESCHEDULE_FEE_CENTS = 3000;
export const RESCHEDULE_FEE_LABEL = `$${RESCHEDULE_FEE_CENTS / 100}`;
