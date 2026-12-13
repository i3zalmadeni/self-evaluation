# ترحيلات قاعدة البيانات

قاعدة هذا النظام هي **قاعدة النواة الرقمية نفسها** (مشروع Supabase `labeedsch_PC`). جداوله بالبادئة `se_` ودوالّه بالبادئة `se_`.

## الترحيلات المطبَّقة (سجل Supabase)
`se_0001_core_cycles_reference_assignments` · `se_0002_seed_official_guide_1447` · `se_0003_exclude_private_only_indicators` · `se_0004_evidence_module` · `se_0005_evidence_read_policy_by_columns` · `se_team_management` · `se_team_revoke_trigger_funcs` · `se_improvement_and_shared_evidence` · `se_indicator_guidance_tables` · `se_guidance_public_read` · `se_whatsapp_tokens_public_views` · `se_whatsapp_settings_audit_fix` · `se_evaluation_pct_logic` · `se_0006_cycle_academic_year` (ملفه هنا)

## القاعدة
- الترحيلات الجديدة تُضاف هنا بصيغة `se_NNNN_وصف.sql` **بعد** تطبيقها على القاعدة، ويبقى مخطط الجداول في `docs/schema.md`.
- لا يعدّل أي ترحيل جداول النواة (staff_members، academic_years، roles…) ولا يحذف منها؛ التعديل عليها من مستودع النواة (i3zalmadeni/PS).
- الترحيلات القديمة (001–021) لمشروع Supabase السابق محفوظة في `legacy/supabase/` للرجوع فقط.

- se_0007 — evidence_date، دالة se_public_owners، سياسة قراءة سجل النشاط للمنسق.
- se_0008 — due_date لإسنادات المؤشرات، وعرض se_public_evidence_stubs (عدد الشواهد المعتمدة المنشورة فقط).
- se_0009 — (مستوى النواة) عرض grantable_permissions، ومنع منح صلاحية نظام غير مفعّل، ودالة linked_systems.
- se_0010 — (مستوى النواة) مناصب المنسقين الثلاثة، ومنسق نشط واحد لكل نطاق، وعرض coordinator_positions.
- se_0012 — عمود category (نوع الشاهد) في se_evidence، وقبول الصور في ملفات الشواهد وحد 10 ميغابايت للملف (المساحة se-evidence وقيود se_evidence_files وسياسة الإدراج في التخزين).
- se_0013 — سياسات قراءة: المنسوب (غير عضو الفريق) يقرأ إسناداته ودورته فقط، ليظهر له مكتبه بمؤشراته.
- se_0014 — دالة se_staff_contact_status: حالة الجوال وموافقة واتساب لكل منسوب (بلا كشف الرقم) للمنسق ومدير النواة.
- se_0016 — تذكيرات واتساب اليدوية: دالة se_staff_wa_phones (أرقام المنسوبين للمنسق ومدير النواة فقط)، وحالة manual في سجل الرسائل، وقالب evaluation_reminder.
- se_0017 — أرشفة الشواهد (حالة archived وعمود archived_from) وأرشفة مرفقات الفريق (archived_at وسياسة التعديل للمنسق).
- se_0018 — تاريخ الوثيقة (doc_date) ودالة se_edit_evidence_details لتعديل بيانات المرفق (المنسق ومقيّم المؤشر).
- se_0019 — رابط الشاهد ووصفه (external_url، link_desc)؛ الشاهد يصح بملف أو برابط.
- se_0020 — حد ملف الشاهد 20 ميغابايت (بدل 10).
- se_0021 — عمود data_sources في se_evaluations (كان غيابه يرفض حفظ التقييم).
- se_0022 — se_eval_level بصلاحية المالك (كان حفظ التقييم بنسبة يُرفض 42501).
