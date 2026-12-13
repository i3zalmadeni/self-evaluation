-- عمود «مصادر البيانات» في التقييم: كان في النظام السابق (legacy 004) وترسله الواجهة، ولم يُنقل إلى se_evaluations
-- فكان كل حفظ للتقييم يُرفض. إضافة فقط.
-- مطبَّق على قاعدة النواة (labeedsch_PC) بتاريخ 2026-12-14.

alter table public.se_evaluations add column if not exists data_sources text;

notify pgrst, 'reload schema';
