-- رفع حد ملف الشاهد من 10 إلى 20 ميغابايت (قيد الجدول ومساحة التخزين se-evidence).
-- مطبَّق على قاعدة النواة (labeedsch_PC) بتاريخ 2026-12-14.

alter table public.se_evidence_files drop constraint if exists se_evidence_files_size_bytes_check;
alter table public.se_evidence_files add constraint se_evidence_files_size_bytes_check check (size_bytes > 0 and size_bytes <= 20971520);

update storage.buckets set file_size_limit = 20971520 where id = 'se-evidence';
