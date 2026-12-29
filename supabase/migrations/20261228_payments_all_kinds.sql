-- Record every kind of Stripe payment in public.payments, not just single sessions.
-- Used by app/api/webhook/route.ts (lib/payments/record.ts) and the admin dashboard.
-- Safe to run more than once. Changes no existing amounts.

begin;

alter table public.payments
 add column if not exists kind text,                      -- session, package, digital, course, bundle, installment, gift, reschedule_fee, other
 add column if not exists description text,               -- what was bought, e.g. "8-Session Pack"
 add column if not exists customer_email text,
 add column if not exists customer_name text,
 add column if not exists amount_refunded_cents integer not null default 0,
 add column if not exists stripe_invoice_id text,         -- payment plan installments
 add column if not exists paid_at timestamptz;

-- One row per Stripe payment, however many events report it
create unique index if not exists payments_stripe_payment_intent_id_key
 on public.payments (stripe_payment_intent_id);
create unique index if not exists payments_stripe_invoice_id_key
 on public.payments (stripe_invoice_id);

-- Allow partial refunds
alter table public.payments drop constraint if exists payments_status_check;
alter table public.payments add constraint payments_status_check
 check (status in ('pending', 'succeeded', 'failed', 'refunded', 'partially_refunded'));

-- Fill in the 33 older rows (all session payments, bulk-loaded Nov 13)
update public.payments p
set kind = 'session',
    description = coalesce(p.description,
      case when s.session_type = 'group' then 'Group Class Session' else '1-on-1 Session' end
      || coalesce(' - ' || nullif(s.subject, ''), '')),
    customer_email = coalesce(p.customer_email, lower(s.parent_email)),
    customer_name = coalesce(p.customer_name, s.parent_name)
from public.sessions s
where p.session_id = s.id and p.kind is null;

update public.payments set kind = 'other' where kind is null;

-- Access stays as it is: admins (app_metadata role) manage all rows, parents see rows
-- linked to their own profile, the webhook writes with the service key.

commit;
