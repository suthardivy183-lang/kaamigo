-- Apply after schema.sql. Resolve existing overlapping open jobs before migrating.
begin;
alter table public.demo_settings add column if not exists service_rules jsonb;
alter table public.bookings
  add column if not exists operations jsonb,
  add column if not exists area_km integer,
  add column if not exists offer_expires_at timestamptz,
  add column if not exists attempted_ids text[],
  add column if not exists max_visit_fee integer,
  add column if not exists cancel_reason text,
  add column if not exists activity jsonb,
  add column if not exists updated_activity_at bigint,
  add column if not exists visit_at bigint,
  add column if not exists customer_feed text;
create unique index if not exists one_open_job_per_partner on public.bookings(technician_id)
  where status in ('REQUESTED','ACCEPTED','IN_PROGRESS','BILLED');

-- The server supplies the expected preimages. Lock in stable order, then check
-- every participant before changing any row, including the reassignment target.
create or replace function public.commit_dispatch(
  before_job jsonb, after_job jsonb, before_pros jsonb, after_pros jsonb, debit jsonb
) returns void language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  old_pro public.technicians;
  current_pro public.technicians;
  old_job public.bookings;
  current_job public.bookings;
  next_job public.bookings;
  patch public.technicians;
begin
  next_job := jsonb_populate_record(null::public.bookings, after_job);
  next_job.updated_activity_at := (next_job.activity->-1->>'at')::bigint;
  for old_pro in select * from jsonb_populate_recordset(null::public.technicians,before_pros) order by id loop
    select * into current_pro from public.technicians where id = old_pro.id for update;
    if not found or current_pro is distinct from old_pro then
      raise exception 'Partner changed' using errcode='40001';
    end if;
    if current_pro.id = next_job.technician_id and ((next_job.status = 'REQUESTED' and (before_job is null or before_job->>'technician_id' is distinct from next_job.technician_id)) or
       (next_job.status = 'ACCEPTED' and before_job->>'status' = 'REQUESTED'))
       and (current_pro.status <> 'AVAILABLE' or current_pro.availability_expires_at <= clock_timestamp()) then
      raise exception 'No longer available' using errcode='40001';
    end if;
  end loop;
  if before_job is null then
    insert into public.bookings select (next_job).*;
  else
    old_job := jsonb_populate_record(null::public.bookings,before_job);
    select * into current_job from public.bookings where id = next_job.id for update;
    if not found or current_job is distinct from old_job or
      (next_job.status = 'ACCEPTED' and current_job.offer_expires_at <= clock_timestamp()) then
      raise exception 'Offer changed' using errcode='40001';
    end if;
    update public.bookings set status=next_job.status, technician_id=next_job.technician_id,
      attempted_ids=next_job.attempted_ids, offer_expires_at=next_job.offer_expires_at,
      cancel_reason=next_job.cancel_reason, otp_verified_at=next_job.otp_verified_at,
      operations=next_job.operations, updated_activity_at=next_job.updated_activity_at, activity=next_job.activity, labor_amount=next_job.labor_amount, parts_amount=next_job.parts_amount,
      receipt_photo_url=next_job.receipt_photo_url, hardware_shop_name=next_job.hardware_shop_name,
      hardware_bill_no=next_job.hardware_bill_no, payment_method=next_job.payment_method,
      warranty_expires_at=next_job.warranty_expires_at, wallet_deducted=next_job.wallet_deducted where id=next_job.id;
  end if;
  for patch in select * from jsonb_populate_recordset(null::public.technicians,after_pros) loop
    update public.technicians set status=patch.status, missed_pings=patch.missed_pings,
      completed_jobs=patch.completed_jobs, wallet_balance=patch.wallet_balance, availability_expires_at=patch.availability_expires_at
      where id=patch.id;
  end loop;
  if debit is not null then
    insert into public.wallet_transactions select * from jsonb_populate_record(null::public.wallet_transactions,debit);
  end if;
end $$;
revoke all on function public.commit_dispatch(jsonb,jsonb,jsonb,jsonb,jsonb) from public;
do $$ begin
  if exists(select 1 from pg_roles where rolname='anon') then
    revoke all on function public.commit_dispatch(jsonb,jsonb,jsonb,jsonb,jsonb) from anon, authenticated;
    grant execute on function public.commit_dispatch(jsonb,jsonb,jsonb,jsonb,jsonb) to service_role;
  end if;
end $$;
commit;
