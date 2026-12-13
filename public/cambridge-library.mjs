import {CAMBRIDGE_EXAMS,MASIRA_FOR_NIMA} from './cambridge-focus.mjs';

export function renderCambridgeLibrary(catalog={}, {exam,loading,error,demo}={}, {esc,I,btn,num,fmt,renderCatalog}) {
  const papers=(catalog.exams||[]).filter(paper=>paper.exam===exam);
  const paperIds=new Set(papers.map(paper=>paper.id));
  const attempts=(catalog.attempts||[]).filter(attempt=>paperIds.has(attempt.examId));
  const active=attempts.filter(attempt=>attempt.current<attempt.total).sort((a,b)=>String(b.updatedAt||b.createdAt||'').localeCompare(String(a.updatedAt||a.createdAt||'')))[0];
  const featured=papers.find(paper=>paper.id===MASIRA_FOR_NIMA.referencePaperId);
  const labels=['آکادمیک','جنرال'];
  const types=`<div class="cambridge-type-switch" role="group" aria-label="نوع آزمون کمبریج">${CAMBRIDGE_EXAMS.map((value,i)=>`<button type="button" data-action="practice-cambridge-exam" data-exam="${value}" aria-pressed="${exam===value}"><strong>${labels[i]}</strong><small lang="en">${esc(value)}</small></button>`).join('')}</div>`;
  const stats=papers.length?`<dl class="cambridge-library-stats" aria-label="آزمون‌ها و پیشرفت من"><div><dt>تست در دسترس</dt><dd>${num(papers.length)}</dd></div><div><dt>نوبت کامل من</dt><dd>${num(attempts.filter(a=>a.current>=a.total).length)}</dd></div></dl>`:'';
  const resume=active?`<section class="cambridge-resume"><div class="cambridge-resume-icon">${I('play')}</div><div class="cambridge-resume-copy"><span>از همان‌جا ادامه بده</span><h2 dir="auto">${esc(active.title)}</h2><p>${num(active.current)} از ${num(active.total)} مهارت ثبت شده${active.updatedAt||active.createdAt?' · '+esc(fmt(active.updatedAt||active.createdAt)):''}</p></div>${btn('ادامهٔ تمرین','practice-open','arrow','primary',`data-id="${esc(active.id)}"`)}</section>`:'';
  const reference=featured?`<section class="cambridge-resume cambridge-reference"><div class="cambridge-resume-icon">${I('book')}</div><div class="cambridge-resume-copy"><span>آزمون نمونهٔ ${esc(MASIRA_FOR_NIMA.name)}</span><h2 dir="ltr">${esc(featured.title)}</h2><p>قالب و امکانات همین آزمون در همهٔ تست‌ها استفاده می‌شود.</p></div>${btn('باز کردن تست نمونه','practice-detail','arrow','sm',`data-id="${esc(featured.id)}" data-skill="${MASIRA_FOR_NIMA.defaultSkill}"`)}</section>`:'';
  const content=loading
    ? '<div class="cambridge-library-loading" role="status"><span class="cambridge-loading-dot" aria-hidden="true"></span>در حال آماده‌کردن آزمون‌های کمبریج…</div>'
    : error
      ? `<div class="cambridge-library-error" role="alert">${I('info')}<span>${esc(error)}</span>${btn('تلاش دوباره','practice-reload','refresh','sm')}</div>`
      : papers.length?renderCatalog(papers)
        : `<div class="cambridge-library-empty"><span class="cambridge-empty-icon">${I('book')}</span><h2>تمرین با آزمون‌های کمبریج</h2><p>${demo?'برای بازکردن آزمون و ذخیرهٔ پاسخ‌ها وارد حسابت شو.':'آزمونی در این دسته در دسترس نیست.'}</p>${demo?btn('ورود به حساب','exit-demo','user','primary'):btn('تلاش دوباره','practice-reload','refresh','sm')}</div>`;
  return `<section class="cambridge-library" aria-labelledby="cambridge-library-title"><header class="cambridge-library-heading"><div><span class="cambridge-library-kicker">${esc(MASIRA_FOR_NIMA.name)}</span><h1 id="cambridge-library-title">تمرین کمبریج</h1><p>آزمون و مهارتت را انتخاب کن. می‌توانی آزاد تمرین کنی یا آزمون زمان‌دار بدهی.</p></div><div class="cambridge-library-mark" aria-hidden="true">${I('book')}<span lang="en">CAMBRIDGE<br>IELTS</span></div></header><div class="cambridge-library-overview">${types}${stats}</div>${resume}${reference}<section class="cambridge-library-catalog" aria-label="انتخاب کتاب و تست" aria-busy="${Boolean(loading)}">${content}</section></section>`;
}
