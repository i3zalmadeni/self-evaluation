-- رابط إلكتروني للشاهد ووصفه. الشاهد يصح بملف أو برابط. إضافات فقط.
-- مطبَّق على قاعدة النواة (labeedsch_PC) بتاريخ 2026-12-13.

alter table public.se_evidence add column if not exists external_url text;
alter table public.se_evidence add column if not exists link_desc text;
alter table public.se_evidence drop constraint if exists se_evidence_external_url_check;
alter table public.se_evidence add constraint se_evidence_external_url_check check (external_url is null or external_url ~* '^https?://[^[:space:]]+$');

do $$
declare f text;
begin
  select pg_get_functiondef('public.se_evidence_guard'::regproc) into f;
  f := replace(f, 'new.status in (''under_review'',''approved'') and not exists',
    'new.status in (''under_review'',''approved'') and new.external_url is null and not exists');
  if f not like '%new.external_url is null%' then raise exception 'guard not patched'; end if;
  f := replace(f, 'يلزم رفع ملف واحد على الأقل', 'يلزم رفع ملف أو إضافة رابط');
  execute f;
end $$;

drop function if exists public.se_edit_evidence_details(uuid, text, text, date, text);
create or replace function public.se_edit_evidence_details(p_id uuid, p_title text, p_category text, p_doc_date date, p_description text, p_url text default null, p_link_desc text default null)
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
  -- لا يبقى شاهد مرسل أو معتمد بلا ملف ولا رابط
  if e.status in ('under_review', 'approved') and nullif(trim(coalesce(p_url, '')), '') is null
     and not exists (select 1 from public.se_evidence_files f where f.evidence_id = p_id) then
    raise exception 'هذا الشاهد لا ملف له، فلا يمكن حذف رابطه';
  end if;
  update public.se_evidence set title = trim(p_title), category = p_category, doc_date = p_doc_date, description = p_description,
    external_url = nullif(trim(coalesce(p_url, '')), ''), link_desc = nullif(trim(coalesce(p_link_desc, '')), '') where id = p_id;
  return true;
end $$;
revoke all on function public.se_edit_evidence_details(uuid, text, text, date, text, text, text) from public, anon;
grant execute on function public.se_edit_evidence_details(uuid, text, text, date, text, text, text) to authenticated;

notify pgrst, 'reload schema';
