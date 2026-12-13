-- أرشفة الشواهد ومرفقات الفريق للمنسق. إضافات فقط، لا حذف بيانات.
-- مطبَّق على قاعدة النواة (labeedsch_PC) بتاريخ 2026-12-13.
-- الشاهد المؤرشف حالته archived فيخرج تلقائياً من أعداد المعتمد والموقع العام، وتُحفظ حالته السابقة للاستعادة.

alter table public.se_evidence add column if not exists archived_from text;
alter table public.se_evidence drop constraint if exists se_evidence_status_check;
alter table public.se_evidence add constraint se_evidence_status_check
  check (status = any (array['new','under_review','approved','needs_completion','rejected','archived']));

create or replace function public.se_evidence_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare coord boolean := public.se_is_coordinator();
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    new.submitted_by := coalesce(new.submitted_by, public.current_staff_id());
    return new;
  end if;
  if new.cycle_id <> old.cycle_id or new.indicator_id <> old.indicator_id then
    raise exception 'لا يمكن نقل الشاهد إلى مؤشر أو دورة أخرى';
  end if;
  if not coord then
    new.review_note := old.review_note; new.reviewed_by := old.reviewed_by; new.reviewed_at := old.reviewed_at;
    new.submitted_by := old.submitted_by;
  end if;
  new.archived_from := old.archived_from;
  if new.status is distinct from old.status then
    if not coord and not (new.status = 'under_review' and old.status in ('new','needs_completion')) then
      raise exception 'تغيير حالة الشاهد غير مسموح';
    end if;
    if new.status = 'archived' then
      new.archived_from := old.status;
    elsif old.status = 'archived' then
      -- الاستعادة تعيد الحالة السابقة نفسها دون تغيير بيانات المراجعة
      new.status := coalesce(old.archived_from, 'new');
      new.archived_from := null;
    else
      if new.status in ('under_review','approved') and not exists (select 1 from public.se_evidence_files f where f.evidence_id = new.id) then
        raise exception 'يلزم رفع ملف واحد على الأقل قبل الإرسال أو الاعتماد';
      end if;
      if coord and new.status in ('approved','rejected','needs_completion') then
        new.reviewed_by := public.current_staff_id(); new.reviewed_at := now();
      end if;
    end if;
  elsif not coord and old.status not in ('new','needs_completion') then
    raise exception 'لا يمكن تعديل شاهد قيد المراجعة أو معتمد';
  end if;
  return new;
end $$;

-- إجمالي الشواهد في نظرة المؤشرات ورابط المسؤول لا يشملان المؤرشف
do $$
declare v text; f text;
begin
  v := pg_get_viewdef('public.se_cycle_indicator_overview'::regclass);
  v := replace(v, 'WHERE ((ev.cycle_id = c.id) AND ((ev.indicator_id', 'WHERE ((ev.cycle_id = c.id) AND (ev.status <> ''archived''::text) AND ((ev.indicator_id');
  if v not like '%ev.status <> ''archived''%' then raise exception 'overview not patched'; end if;
  execute 'create or replace view public.se_cycle_indicator_overview with (security_invoker = '
    || coalesce((select split_part(o, '=', 2) from pg_class c, unnest(c.reloptions) o where c.oid = 'public.se_cycle_indicator_overview'::regclass and o like 'security_invoker=%'), 'false')
    || ') as ' || v;
  select pg_get_functiondef(p.oid) into f from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'se_get_access_link_data';
  f := replace(f, 'and e.indicator_id = i.id), ''[]''::jsonb),', 'and e.indicator_id = i.id and e.status <> ''archived''), ''[]''::jsonb),');
  if f not like '%e.status <> ''archived''%' then raise exception 'access link not patched'; end if;
  execute f;
end $$;

alter table public.se_team_files add column if not exists archived_at timestamptz;
grant update (archived_at) on public.se_team_files to authenticated;
drop policy if exists se_tfiles_update on public.se_team_files;
create policy se_tfiles_update on public.se_team_files for update to authenticated
  using (public.se_is_coordinator()) with check (public.se_is_coordinator());

notify pgrst, 'reload schema';
