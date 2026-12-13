/* صفحات: المؤشرات والتقييم، صفحة المؤشر، الشواهد */
(() => {
const { sb, h, raw, $, put, S, L, lab, opts, nf, dt, dtt, today, codeCmp, staffName, staffOpts, toast, run, must, ask, sure, badge, sb_, table, btn, pageHead, panel, isCoord, role, canReview, csv, evFacts } = App;
const F = { dom: '', st: '', mine: false, q: '' };
App.indFilter = o => Object.assign(F, { dom: '', st: '', mine: false, q: '' }, o);
// أنواع ملفات الشواهد المسموحة (تطابق إعداد مساحة التخزين se-evidence وقيود الجدول): الامتداد ← نوع MIME
const EV_MIME = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const EV_MAX = 10485760, EV_TYPES_TXT = 'PDF أو Word أو Excel أو صورة (JPG، PNG، WebP)';
// أنواع الشواهد (تُحفظ في عمود التصنيف category)
const EV_LINK = 'رابط إلكتروني';
const EV_KINDS = ['تقرير', 'محضر', 'سجل', 'خطة', 'قرار أو تعميم', 'نموذج', 'صورة', EV_LINK, 'أخرى'];
// رابط الشاهد ووصفه
const LINK_FIELDS = [{ k: 'external_url', l: 'رابط إلكتروني', ph: 'https://…' }, { k: 'link_desc', l: 'وصف الرابط', ph: 'مثال: مجلد صور البرنامج' }];
// فارغ ← null، وغير الصحيح ← false، ولا يُقبل إلا http وhttps
const linkUrl = v => {
  if (!v) return null;
  const s = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : 'https://' + v;
  try { const u = new URL(s); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !/\s/.test(v) ? u.href : false; } catch { return false; }
};
// يُظهر حقلي الرابط عند اختيار نوع «رابط إلكتروني»، وحقل الملف لغيره
const kindToggle = () => {
  const sel = document.getElementById('f_category'); if (!sel) return;
  const show = (k, on) => { const el = document.getElementById('f_' + k)?.closest('.fld'); if (el) el.style.display = on ? '' : 'none'; };
  const sync = () => { const link = sel.value === EV_LINK; show('external_url', link); show('link_desc', link); show('files', !link); };
  sel.addEventListener('change', sync); sync();
};
// رسالة واضحة لسبب فشل إضافة الشاهد أو رفع ملفه
const upErr = e => {
  const m = String(e?.message || e || ''), c = String(e?.code || '') + ' ' + String(e?.statusCode || e?.status || '');
  if (/غير منطبق/.test(m)) return m;
  if (/row-level security|unauthorized|not authorized/i.test(m) || /42501|403/.test(c)) return 'لا تملك صلاحية إضافة شاهد على هذا المؤشر. الإضافة متاحة للمسؤول عن المؤشر ومقيّمه ومنسق التقويم، وفي دورة نشطة فقط.';
  if (/mime|not supported/i.test(m) || /415/.test(c)) return 'نوع الملف غير مسموح. الأنواع المسموحة: ' + EV_TYPES_TXT + '.';
  if (/maximum allowed size|too large|exceeded/i.test(m) || /413/.test(c)) return 'حجم الملف أكبر من الحد المسموح (10 ميغابايت).';
  if (/jwt|token/i.test(m) || /401/.test(c)) return 'انتهت جلسة الدخول. سجّل الدخول من جديد ثم أعد المحاولة.';
  if (/failed to fetch|networkerror|load failed|network|timeout/i.test(m)) return 'انقطع الاتصال أثناء الرفع. تحقق من الإنترنت ثم أعد المحاولة.';
  return App.errMsg(e);
};

// المؤشرات المسندة لي (مباشرة أو عبر المجال) كمقيّم أو مسؤول
async function myIndicators() {
  if (!S.me.staff_id) return new Set();
  const r = await must(sb.from('staff_responsibilities').select('indicator_id').eq('cycle_id', S.cid).eq('staff_id', S.me.staff_id));
  return new Set(r.map(x => x.indicator_id));
}

Pages.inds = async () => {
  const nc = App.needCycle(); if (nc) return nc;
  const ref = await App.ref();
  const [ov, ia, mine] = await Promise.all([
    must(sb.from('cycle_indicator_overview').select('*').eq('cycle_id', S.cid)),
    must(sb.from('indicator_assignments').select('indicator_id,staff_id,kind').eq('cycle_id', S.cid)),
    F.mine ? myIndicators() : Promise.resolve(null),
  ]);
  const om = Object.fromEntries(ov.map(o => [o.indicator_id, o]));
  let rows = ref.inds.map(i => ({ i, o: om[i.id] || {}, ev: ia.filter(a => a.indicator_id === i.id && a.kind === 'evaluator'), rs: ia.filter(a => a.indicator_id === i.id && a.kind === 'responsible') }));
  if (F.dom) rows = rows.filter(r => r.i.dom.id === F.dom);
  if (F.st) rows = rows.filter(r => (r.o.eval_status || 'not_evaluated') === F.st);
  if (mine) rows = rows.filter(r => mine.has(r.i.id));
  if (F.q) rows = rows.filter(r => (r.i.code + ' ' + r.i.official_text).includes(F.q));
  const lv = await must(sb.from('evaluation_levels').select('id,label_ar'));
  const lm = Object.fromEntries(lv.map(l => [l.id, l.label_ar]));
  const html = h`${pageHead('المؤشرات والتقييم', btn('تصدير CSV', 'indCsv'))}
  <div class="flt"><select id="fDom"><option value="">كل المجالات</option>${ref.domains.map(d => h`<option value="${d.id}" ${F.dom === d.id ? raw('selected') : ''}>${d.name_ar}</option>`)}</select>
   <select id="fSt"><option value="">كل الحالات</option>${Object.entries(L.eval).map(([k, v]) => h`<option value="${k}" ${F.st === k ? raw('selected') : ''}>${v}</option>`)}</select>
   <label class="chk"><input type="checkbox" id="fMine" ${F.mine ? raw('checked') : ''}> مؤشراتي فقط</label>
   <input id="fQ" placeholder="بحث بالرمز أو النص" value="${F.q}"></div>
  <div class="pn">${table([
    { h: 'الرمز', f: r => h`<a href="#ind/${r.i.id}" dir="ltr"><b>${r.i.code}</b></a>` }, { h: 'المؤشر', f: r => App.short(r.i.official_text, 80) },
    { h: 'المسؤول', f: r => r.rs.map(x => staffName(x.staff_id)).join('، ') || '—' }, { h: 'المقيّم', f: r => r.ev.map(x => staffName(x.staff_id)).join('، ') || '—' },
    { h: 'الحالة', f: r => sb_('eval', r.o.eval_status || 'not_evaluated') }, { h: 'النسبة', f: r => r.o.achievement_pct != null ? nf(r.o.achievement_pct) + '%' : '—' },
    { h: 'المستوى', f: r => lm[r.o.level_id] || '—' }, { h: 'الشواهد', f: r => `${nf(r.o.approved_evidence || 0)} / ${nf(r.o.total_evidence || 0)}` },
  ], rows, 'لا توجد مؤشرات مطابقة')}</div>
  <p class="muted">الشواهد: المعتمدة / الإجمالي. المؤشر الذي لا تقييم له يظهر «لم يُقيَّم» ولا يُحسب صفراً.</p>`;
  Act.indCsv = () => csv('المؤشرات', [{ h: 'الرمز', x: r => r.i.code }, { h: 'المؤشر', x: r => r.i.official_text }, { h: 'الحالة', x: r => L.eval[r.o.eval_status || 'not_evaluated'] }, { h: 'النسبة', x: r => r.o.achievement_pct ?? '' }, { h: 'المستوى', x: r => lm[r.o.level_id] || '' }], rows);
  return { html, after: v => { const re = () => App.refresh();
    $('#fDom', v).onchange = e => { F.dom = e.target.value; re(); }; $('#fSt', v).onchange = e => { F.st = e.target.value; re(); }; $('#fMine', v).onchange = e => { F.mine = e.target.checked; re(); };
    $('#fQ', v).onchange = e => { F.q = e.target.value.trim(); re(); }; } };
};

// ===== صفحة المؤشر =====
Pages.ind = async ([id]) => {
  const nc = App.needCycle(); if (nc) return nc;
  const ref = await App.ref(); const ind = ref.im[id]; if (!ind) return h`<div class="pn"><p>المؤشر غير موجود.</p></div>`;
  const [ev, ia, da, se, evd, vc, tk, dl, lv, ei, pv, gd, gde] = await Promise.all([
    must(sb.from('evaluations').select('*').eq('cycle_id', S.cid).eq('indicator_id', id).maybeSingle()),
    must(sb.from('indicator_assignments').select('*').eq('cycle_id', S.cid).eq('indicator_id', id)),
    must(sb.from('domain_assignments').select('*').eq('cycle_id', S.cid).eq('domain_id', ind.dom.id)),
    must(sb.from('suggested_evidence').select('*').eq('indicator_id', id).order('created_at')),
    must(sb.from('evidence').select('*, evidence_files(id,file_name)').eq('cycle_id', S.cid).eq('indicator_id', id).order('created_at', { ascending: false })),
    must(sb.from('visit_cards').select('*, technical_visits!inner(id,visit_date,target_party,cycle_id,status)').eq('indicator_id', id).eq('technical_visits.cycle_id', S.cid)),
    must(sb.from('tasks').select('*').eq('cycle_id', S.cid).eq('indicator_id', id)),
    must(sb.from('deadlines').select('*').eq('cycle_id', S.cid).eq('indicator_id', id)),
    must(sb.from('evaluation_levels').select('*').order('sort_order')),
    must(sb.from('evidence_indicators').select('evidence_id').eq('indicator_id', id)),
    isCoord() ? must(sb.from('technical_visits').select('id,visit_date,target_party,status').eq('cycle_id', S.cid).eq('status', 'planned').order('visit_date')) : [],
    must(sb.from('indicator_guidance').select('interpretation,significance').eq('indicator_id', id).maybeSingle()),
    must(sb.from('indicator_guidance_evidence').select('sort_order,title').eq('indicator_id', id).order('sort_order')),
  ]);
  // الارتباطات: شواهد مشتركة مع مؤشرات أخرى، وبطاقات زيارة تشمل مؤشرات من مجالات أخرى
  const ownIds = new Set(evd.map(e => e.id)), sharedIds = ei.map(x => x.evidence_id).filter(x => !ownIds.has(x)), visitIds = [...new Set(vc.map(v => v.visit_id))];
  const [sharedEv, evLinks, visitMates] = await Promise.all([
    sharedIds.length ? must(sb.from('evidence').select('*, evidence_files(id,file_name)').eq('cycle_id', S.cid).in('id', sharedIds)) : [],
    evd.length ? must(sb.from('evidence_indicators').select('evidence_id,indicator_id').in('evidence_id', evd.map(e => e.id))) : [],
    visitIds.length ? must(sb.from('visit_cards').select('visit_id,indicator_id').in('visit_id', visitIds)) : [],
  ]);
  const evAll = [...evd, ...sharedEv].filter(e => e.status !== 'archived'), evArch = evd.filter(e => e.status === 'archived');
  const lm = Object.fromEntries(lv.map(l => [l.id, l.label_ar]));
  const resp = ia.filter(a => a.kind === 'responsible'), evalr = ia.filter(a => a.kind === 'evaluator');
  const dResp = da.filter(a => a.kind === 'responsible'), dEval = da.filter(a => a.kind === 'evaluator');
  const iEvaluate = isCoord() || role() === 'principal' || evalr.some(a => a.staff_id === S.me.staff_id) || dEval.some(a => a.staff_id === S.me.staff_id);
  const canUpload = role() === 'coordinator' || (['team_member', 'member'].includes(role()) && [...ia, ...da].some(a => a.staff_id === S.me.staff_id));
  const cyc = App.cycle();
  const names = l => l.length ? l.map(a => staffName(a.staff_id)).join('، ') : '—';
  // حفظ دوال المعالجة المرتبطة بهذا المؤشر
  Act.evEdit = async () => {
    const stOpts = [['draft', L.eval.draft], ['submitted', L.eval.submitted]]; if (isCoord() || role() === 'principal') stOpts.push(['approved', L.eval.approved]);
    const v = await ask('تقييم المؤشر ' + ind.code, [
      { k: 'achievement_pct', l: 'نسبة التحقق (%)', t: 'number', min: 0, max: 100, hint: 'يُشتق المستوى منها: التميز 90+، التقدم 75، الانطلاق 50، التهيئة أقل' },
      { k: 'status', l: 'حالة التقييم', t: 'select', req: 1, o: stOpts }, { k: 'justification', l: 'مبررات التقييم', t: 'textarea', rows: 5 },
      { k: 'strengths', l: 'جوانب القوة', t: 'textarea' }, { k: 'gaps_notes', l: 'الفجوات والملاحظات', t: 'textarea' }, { k: 'data_sources', l: 'مصادر البيانات', t: 'textarea', rows: 2 }], ev || { status: 'draft' }, { wide: true });
    if (!v) return;
    if (v.status !== 'draft' && (v.achievement_pct == null || !v.justification)) return toast('النسبة والمبررات مطلوبتان قبل الإرسال أو الاعتماد', true);
    const row = { ...v, cycle_id: S.cid, indicator_id: id, evaluated_by: ev?.evaluated_by || S.me.id, approved_by: v.status === 'approved' ? S.me.id : null };
    if (await run(sb.from('evaluations').upsert(row, { onConflict: 'cycle_id,indicator_id' }), 'حُفظ التقييم')) App.refresh();
  };
  Act.seAdd = async () => { const v = await ask('شاهد مقترح', [{ k: 'title', l: 'العنوان', req: 1 }, { k: 'description', l: 'الوصف أو المثال', t: 'textarea' }]); if (v && await run(sb.from('suggested_evidence').insert({ ...v, indicator_id: id }), 'أُضيف')) App.refresh(); };
  Act.seDel = async ({ i }) => { if (await sure('حذف الشاهد المقترح؟') && await run(sb.from('suggested_evidence').delete().eq('id', i), 'حُذف')) App.refresh(); };
  Act.evAdd = () => evAdd(id);
  Act.dlSet = () => App.dlForm({ kind: 'indicator_close', indicator_id: id }, dl[0]);
  Act.indWa = () => App.waIndicator(id, resp);
  const T = x => x instanceof App.Raw ? x.s : String(x ?? '');
  const LVC = { 'التميز': 'excellence', 'التقدم': 'advancement', 'الانطلاق': 'launch', 'التهيئة': 'preparation' };
  const uniq = l => [...new Set(l)];
  const respNames = uniq([...resp, ...dResp].map(a => staffName(a.staff_id))), evalNames = uniq([...evalr, ...dEval].map(a => staffName(a.staff_id)));
  const domIdx = Math.max(0, ref.domains.findIndex(d => d.id === ind.dom.id));
  const DOMC = [0, 3, 2, 1][domIdx % 4];
  const evStatus = ev?.status || 'not_evaluated', lvLabel = ev ? lm[ev.level_id] : null;
  const evApproved = evAll.filter(e => e.status === 'approved').length, tkDone = tk.filter(t => t.status === 'completed').length;
  const due = dl[0]?.due_date;
  const domC = i => [0, 3, 2, 1][Math.max(0, ref.domains.findIndex(d => d.id === i.dom.id)) % 4];
  const why = new Map(); const addWhy = (iid, r) => { if (iid && iid !== id && ref.im[iid]) why.set(iid, [...new Set([...(why.get(iid) || []), r])]); };
  sharedEv.forEach(e => addWhy(e.indicator_id, 'شاهد مشترك')); evLinks.forEach(x => addWhy(x.indicator_id, 'شاهد مشترك')); visitMates.forEach(x => addWhy(x.indicator_id, 'زيارة فنية مشتركة'));
  const relItem = (i, w) => ({ href: '#ind/' + i.id, code: i.code, text: i.official_text, dom: domC(i), domName: i.dom.name_ar, why: w, group: '' });
  const linked = [...why.keys()].sort((a, b) => codeCmp(ref.im[a].code, ref.im[b].code)).map(k => ({ ...relItem(ref.im[k], [...why.get(k), ...(ref.im[k].standard_id === ind.standard_id ? ['المعيار نفسه'] : [])]), group: 'مرتبطة بالشواهد والزيارات' }));
  const sibs = ref.inds.filter(i => i.standard_id === ind.standard_id && i.id !== id && !why.has(i.id)).map(i => ({ ...relItem(i, []), group: 'مؤشرات المعيار نفسه' }));
  const related = [...linked, ...sibs];
  // سجل التعديلات: للمنسق فقط (تفرضه سياسات قاعدة البيانات)، ويفشل بصمت لغيره
  let logHtml = null;
  if (isCoord()) {
    const lg = await sb.from('activity_log').select('action,entity_type,actor_id,created_at,new_data').filter('new_data->>indicator_id', 'eq', id).order('created_at', { ascending: false }).limit(15);
    if (!lg.error) {
      const ids = [...new Set(lg.data.map(x => x.actor_id).filter(Boolean))];
      const pr = ids.length ? await sb.raw.from('staff_members').select('user_id,full_name').in('user_id', ids) : { data: [] };
      const pm = Object.fromEntries((pr.data || []).map(p => [p.user_id, p.full_name]));
      const AC = { insert: 'إضافة', update: 'تعديل', delete: 'حذف' }, EN = { evaluations: 'تقييم', evidence: 'شاهد', tasks: 'مهمة', deadlines: 'موعد', indicator_assignments: 'إسناد', visit_cards: 'بطاقة زيارة', suggested_evidence: 'شاهد مقترح' };
      logHtml = lg.data.length ? T(h`<ul class="ilist">${lg.data.map(x => h`<li><b>${AC[x.action] || x.action} ${EN[x.entity_type] || x.entity_type}</b> <small class="muted">— ${pm[x.actor_id] || 'النظام'} · ${dtt(x.created_at)}</small></li>`)}</ul>`) : '<p class="muted">لا سجلات لهذا المؤشر بعد.</p>';
    }
  }
  // ===== مساحة عمل المؤشر =====
  const active = cyc.status === 'active';
  const levels = lv.filter(l => l.min_pct != null).map(l => ({ id: l.id, label: l.label_ar, code: l.code, min: Number(l.min_pct), max: Number(l.max_pct) }));
  const lvOf = p => p == null || p === '' || isNaN(p) ? null : levels.find(l => p >= l.min && (p < l.max || (l.max === 100 && p <= 100))) || null;
  const doneIds = new Set(vc.map(v => v.visit_id));
  const canMeta = isCoord() || role() === 'principal' || (active && iEvaluate);
  const model = { canMeta, id, ind, ref, cyc, active, ev, evAll, evArch, se, gd, gde, vc, tk, dl, levels, lvOf, mates: visitMates, planned: pv.filter(v => !doneIds.has(v.id)), respNames, evalNames, iEvaluate, canUpload,
    linked, sibs, logHtml, due: dl[0]?.due_date, domIdx, back: App.indBack?.() || { href: '#inds', label: 'العودة للمؤشرات' }, domC };
  const save = async status => {
    const g = k => ($('#iw-' + k)?.value ?? '').trim(), pct = g('pct') === '' ? null : Number(g('pct'));
    if (pct != null && (isNaN(pct) || pct < 0 || pct > 100)) return toast('النسبة بين 0 و100', true);
    if (status !== 'draft' && (pct == null || !g('just'))) return toast('النسبة والمبررات مطلوبتان قبل الإرسال أو الاعتماد', true);
    if (status === 'approved' && !(isCoord() || role() === 'principal')) return;
    const row = { achievement_pct: pct, status, justification: g('just') || null, strengths: g('str') || null, gaps_notes: g('gap') || null, data_sources: g('src') || null,
      cycle_id: S.cid, indicator_id: id, evaluated_by: ev?.evaluated_by || S.me.id, approved_by: status === 'approved' ? S.me.id : null };
    if (await run(sb.from('evaluations').upsert(row, { onConflict: 'cycle_id,indicator_id' }), status === 'draft' ? 'حُفظت المسودة' : status === 'submitted' ? 'أُرسل التقييم للاعتماد' : 'اعتُمد التقييم')) App.refresh();
  };
  const sync = () => {
    const inp = $('#iw-pct'); if (!inp) return; const raw0 = inp.value, l = lvOf(raw0 === '' ? null : Number(raw0));
    document.querySelectorAll('.iw-lv').forEach(b => { const on = !!l && b.dataset.l === l.id; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    const o = $('#iw-lvout'); if (o) o.textContent = l ? 'المستوى المشتق: ' + l.label : 'أدخل النسبة أو اختر المستوى';
  };
  Act.iwLevel = ({ l }) => { const lv0 = levels.find(x => x.id === l), inp = $('#iw-pct'); if (!lv0 || !inp) return; const cur = inp.value === '' ? null : Number(inp.value); if (!cur && cur !== 0 || !(cur >= lv0.min && (cur < lv0.max || (lv0.max === 100 && cur <= 100)))) inp.value = lv0.min; sync(); inp.focus(); };
  Act.iwSave = ({ s }) => save(s);
  Act.iwUp = () => evAdd(id);
  Act.iwVisit = () => App.indVisit(id, model.planned);
  Act.iwTask = () => App.taskForm({ indicator_id: id });
  return { html: App.indWork(model), after: v => { sync(); v.querySelector('#iw-pct')?.addEventListener('input', sync); } };
};

// ===== إضافة شاهد: نموذج مختصر (الاسم، النوع، الملف) =====
// يُنشأ سجل الشاهد أولاً (سياسة التخزين تشترط وجوده)، ثم يُرفع الملف ويُسجَّل؛ وأي فشل بعد ذلك يتراجع عن السجل حتى لا يبقى شاهد بلا ملف.
async function evAdd(iid) {
  const cyc = App.cycle();
  if (!cyc || cyc.status !== 'active') return toast('إضافة الشواهد متاحة في الدورة النشطة فقط.', true);
  const f = [];
  if (!iid) {
    const ref = await App.ref(); let inds = ref.inds;
    if (role() !== 'coordinator') { const mine = await myIndicators(); inds = inds.filter(i => mine.has(i.id)); }
    if (!inds.length) return toast('لا توجد مؤشرات مرتبطة بحسابكم لإضافة شاهد عليها.', true);
    f.push({ k: 'indicator_id', l: 'المؤشر', t: 'select', req: 1, o: inds.map(i => [i.id, `${i.code} — ${App.short(i.official_text, 50)}`]) });
  }
  f.push({ k: 'title', l: 'اسم الشاهد', req: 1, ph: 'عنوان مختصر يعرّف بالشاهد' },
    { k: 'category', l: 'نوع الشاهد', t: 'select', req: 1, o: EV_KINDS.map(k => [k, k]) },
    { k: 'doc_date', l: 'تاريخ الوثيقة (المكتوب عليها)', t: 'date' },
    { k: 'files', l: 'إرفاق الملف', t: 'file', accept: '.pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp', hint: EV_TYPES_TXT + '، حتى 10 ميغابايت' },
    ...LINK_FIELDS);
  const form = ask('إضافة شاهد', f, {}, { submit: 'إضافة الشاهد' }); kindToggle();
  const v = await form; if (!v) return;
  const link = v.category === EV_LINK, x = link ? null : (v.files || [])[0], url = link ? linkUrl(v.external_url) : null;
  if (url === false) return toast('الرابط غير صحيح. انسخه كاملاً، مثل https://example.com', true);
  if (link && !url) return toast('أضف الرابط الإلكتروني.', true);
  if (!link && !x) return toast('اختر ملف الشاهد.', true);
  const ext = x && x.name.includes('.') ? x.name.split('.').pop().toLowerCase() : '', mime = EV_MIME[ext];
  if (x) {
    if (!mime) return toast(`نوع الملف غير مسموح: ${x.name}. الأنواع المسموحة: ${EV_TYPES_TXT}.`, true);
    if (!x.size) return toast('الملف فارغ ولا يمكن رفعه.', true);
    if (x.size > EV_MAX) return toast(`حجم الملف ${nf(Math.ceil(x.size / 1048576))} ميغابايت، والحد المسموح 10 ميغابايت.`, true);
  }
  if (!navigator.onLine) return toast('لا يوجد اتصال بالإنترنت. أعد المحاولة عند عودة الاتصال.', true);
  const eid = crypto.randomUUID(), ind = iid || v.indicator_id, path = x ? `${eid}/${crypto.randomUUID()}.${ext}` : null;
  if (x) toast('جارٍ رفع الملف…');
  const ins = await sb.from('evidence').insert({ id: eid, cycle_id: S.cid, indicator_id: ind, title: v.title, category: v.category, evidence_date: today(), doc_date: v.doc_date, external_url: url, link_desc: url ? v.link_desc : null, uploaded_by: S.me.staff_id, status: 'new' });
  if (ins.error) { console.error(ins.error); return toast('تعذّرت إضافة الشاهد: ' + upErr(ins.error), true); }
  const undo = async () => { try { await sb.storage.from('se-evidence').remove([path]); } catch {} await sb.from('evidence').delete().eq('id', eid); };
  if (!x) { toast('أُضيف الشاهد بالرابط'); return App.refresh(); }
  // بعض الأجهزة (آيباد خصوصاً) ترسل الملف بلا نوع أو بنوع مختلف، فيرفضه التخزين: يُثبَّت النوع بحسب الامتداد
  const body = x.type === mime ? x : new Blob([x], { type: mime });
  let up; try { up = await sb.storage.from('se-evidence').upload(path, body, { contentType: mime, upsert: false }); } catch (e) { up = { error: e }; }
  if (up.error) { console.error(up.error); await undo(); return toast('لم يكتمل رفع الملف: ' + upErr(up.error), true); }
  const r = await sb.from('evidence_files').insert({ evidence_id: eid, storage_path: path, file_name: x.name, mime_type: mime, size_bytes: x.size, uploaded_by: S.me.staff_id });
  if (r.error) { console.error(r.error); await undo(); return toast('رُفع الملف لكن تعذّر تسجيله فأُلغيت العملية: ' + upErr(r.error), true); }
  toast('أُضيف الشاهد ورُفع ملفه بنجاح'); App.refresh();
}
Act.evView = ({ id, t }) => App.openViewer(id, t, true);
Act.evReview = async ({ id }) => {
  const v = await ask('مراجعة الشاهد', [{ k: 'status', l: 'الحالة', t: 'select', req: 1, o: Object.entries(L.evid).filter(([k]) => k !== 'archived') }, { k: 'review_note', l: 'ملاحظة المراجعة', t: 'textarea', hint: 'اذكر المطلوب عند اختيار «يحتاج استكمالاً» أو «مرفوض»' }]);
  if (v && await run(sb.from('evidence').update({ ...v, reviewed_by: S.me.id, reviewed_at: new Date().toISOString() }).eq('id', id), 'حُفظت المراجعة')) App.refresh();
};
Act.evDel = async ({ id }) => {
  if (!await sure('حذف الشاهد وملفاته نهائياً؟ لا يمكن التراجع.')) return;
  const fs = await must(sb.from('evidence_files').select('storage_path').eq('evidence_id', id));
  if (fs.length) await sb.storage.from('se-evidence').remove(fs.map(f => f.storage_path));
  await sb.from('evidence_files').delete().eq('evidence_id', id);
  if (await run(sb.from('evidence').delete().eq('id', id), 'حُذف الشاهد')) App.refresh();
};

// تعديل اسم المرفق ونوعه وتفاصيله: للمنسق ومقيّم المؤشر، وقاعدة البيانات تتحقق من الصلاحية
Act.evMeta = async ({ id }) => {
  const e = await must(sb.from('evidence').select('*').eq('id', id).maybeSingle()); if (!e) return toast('الشاهد غير موجود', true);
  const kinds = [...new Set([...EV_KINDS, e.category].filter(Boolean))];
  const form = ask('تعديل بيانات المرفق', [
    { k: 'title', l: 'اسم المرفق', req: 1 }, { k: 'category', l: 'نوع المرفق', t: 'select', req: 1, o: kinds.map(k => [k, k]) },
    { k: 'doc_date', l: 'تاريخ الوثيقة (المكتوب عليها)', t: 'date' }, { k: 'description', l: 'وصف مختصر', t: 'textarea', rows: 3 }, ...LINK_FIELDS], e); kindToggle();
  const v = await form; if (!v) return;
  // الأنواع الأخرى تُبقي رابطها المحفوظ كما هو
  const link = v.category === EV_LINK, url = link ? linkUrl(v.external_url) : e.external_url;
  if (url === false) return toast('الرابط غير صحيح. انسخه كاملاً، مثل https://example.com', true);
  if (link && !url) return toast('أضف الرابط الإلكتروني.', true);
  if (await run(sb.rpc('se_edit_evidence_details', { p_id: id, p_title: v.title, p_category: v.category, p_doc_date: v.doc_date, p_description: v.description, p_url: url, p_link_desc: link ? v.link_desc : e.link_desc }), 'حُفظت البيانات')) App.refresh();
};

// الأرشفة والاستعادة: للمنسق، وقاعدة البيانات تحفظ الحالة السابقة وتتحقق من الصلاحية
Act.evArch = async ({ id }) => {
  if (!await sure('أرشفة الشاهد؟ يُخفى من القوائم والإحصاءات، ويمكنك استعادته لاحقاً.')) return;
  if (await run(sb.from('evidence').update({ status: 'archived' }).eq('id', id), 'أُرشف الشاهد')) App.refresh();
};
Act.evRestore = async ({ id, f }) => {
  if (await run(sb.from('evidence').update({ status: f || 'new' }).eq('id', id), 'استُعيد الشاهد')) App.refresh();
};

// ===== صفحة الشواهد =====
const EF = { st: '' };
App.evFilter = st => { EF.st = st || ''; };
Act.evAddAny = () => evAdd(null);
App.evAdd = evAdd;
Pages.evidence = async () => {
  const nc = App.needCycle(); if (nc) return nc;
  const ref = await App.ref();
  let q = sb.from('evidence').select('*, evidence_files(id,file_name)').eq('cycle_id', S.cid).order('created_at', { ascending: false });
  q = EF.st ? q.eq('status', EF.st) : q.neq('status', 'archived');
  const ev = await must(q);
  const mine = role() === 'team_member' && S.me.staff_id && App.cycle()?.status === 'active'
    ? new Set((await must(sb.from('staff_responsibilities').select('indicator_id').eq('cycle_id', S.cid).eq('staff_id', S.me.staff_id).eq('kind', 'evaluator'))).map(x => x.indicator_id)) : new Set();
  const mgr = isCoord() || role() === 'principal';
  Act.evAddAny = () => evAdd(null);
  const card = e => {
    const arch = e.status === 'archived';
    return h`<li class="ev-card ${e.status}">
      <div class="ev-top"><h3>${e.title}</h3>${sb_('evid', e.status)}</div>
      <div class="ev-tags"><a href="#ind/${e.indicator_id}">المؤشر <span dir="ltr">${ref.im[e.indicator_id]?.code || '—'}</span></a>${e.category ? badge(e.category) : ''}</div>
      ${evFacts(e)}
      ${e.description ? h`<p class="ev-desc">${e.description}</p>` : ''}
      <div class="chips">${btn('معاينة', 'evView', { id: e.id, t: e.title }, 'pri')}${mgr || (!arch && mine.has(e.indicator_id)) ? btn('تعديل', 'evMeta', { id: e.id }) : ''}${arch
        ? (isCoord() ? h`${btn('استعادة', 'evRestore', { id: e.id, f: e.archived_from })}${btn('حذف', 'evDel', { id: e.id }, 'bad')}` : '')
        : h`${canReview() ? btn('مراجعة', 'evReview', { id: e.id }) : ''}${isCoord() ? h`${btn('أرشفة', 'evArch', { id: e.id })}${btn('حذف', 'evDel', { id: e.id }, 'bad')}` : ''}`}</div></li>`;
  };
  const html = h`${pageHead('الشواهد', ['coordinator', 'team_member'].includes(role()) ? btn('+ إضافة شاهد', 'evAddAny', {}, 'pri') : '')}
  <div class="flt"><select id="efSt" aria-label="حالة الشاهد"><option value="">كل الحالات</option>${Object.entries(L.evid).map(([k, v]) => h`<option value="${k}" ${EF.st === k ? raw('selected') : ''}>${v}</option>`)}</select></div>
  ${ev.length ? h`<ul class="ev-grid">${ev.map(card)}</ul>` : h`<div class="pn"><p class="muted empty">لا توجد شواهد</p></div>`}`;
  return { html, after: v => { $('#efSt', v).onchange = e => { EF.st = e.target.value; App.refresh(); }; } };
};
})();
