-- تاريخ الوثيقة، وتعديل بيانات المرفق (الاسم والنوع والتاريخ والوصف) لمنسق التقويم ومقيّم المؤشر. إضافات فقط.
-- مطبَّق على قاعدة النواة (labeedsch_PC) بتاريخ 2026-12-13.

alter table public.se_evidence add column if not exists doc_date date;

-- حارس الشاهد: يُسمح لمقيّم المؤشر بتعديل البيانات دون تغيير الحالة أو المراجعة
do $$
declare f text;
begin
  select pg_get_functiondef('public.se_evidence_guard'::regproc) into f;
  f := replace(f, 'elsif not coord and old.status not in (''new'',''needs_completion'') then',
    'elsif not coord and old.status not in (''new'',''needs_completion'') and not public.se_is_evaluator(old.cycle_id, old.indicator_id) then');
  if f not like '%se_is_evaluator%' then raise exception 'guard not patched'; end if;
  execute f;
end $$;

create or replace function public.se_edit_evidence_details(p_id uuid, p_title text, p_category text, p_doc_date date, p_description text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare e public.se_evidence;
begin
  select * into e from public.se_evidence where id = p_id;
  if not found then raise exception 'الشاهد غير موجود'; end if;
  if not coalesce(public.se_is_coordinator(), false) then
    if not (coalesce(public.se_is_evaluator(e.cycle_id, e.indicator_id), false) and e.status <> 'archived'
            and exists (select 1 from public.se_cycles c where c.id = e.cycle_id and c.status = 'active')) then
      raise exception 'ليست لديك صلاحية تعديل هذا المرفق' using errcode = '42501';
    end if;
  end if;
  if nullif(trim(coalesce(p_title, '')), '') is null then raise exception 'اسم المرفق مطلوب'; end if;
  update public.se_evidence set title = trim(p_title), category = p_category, doc_date = p_doc_date, description = p_description where id = p_id;
  return true;
end $$;
revoke all on function public.se_edit_evidence_details(uuid, text, text, date, text) from public, anon;
grant execute on function public.se_edit_evidence_details(uuid, text, text, date, text) to authenticated;

notify pgrst, 'reload schema';
