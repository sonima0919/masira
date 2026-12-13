const entities = {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'};
export const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => entities[c]);

const symbols = {
  arrow: '<path d="M20 12H4m7-7-7 7 7 7"/>',
  back: '<path d="M4 12h16m-7 7 7-7-7-7"/>',
  help: '<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9a2.75 2.75 0 1 1 4.35 2.22C12.5 12 12 12.35 12 13.5M12 17v.02"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  hidden: '<path d="m3 3 18 18m-4-4c-1.45 1.15-3.1 2-5 2-6.5 0-10-7-10-7a17 17 0 0 1 5-5m3-1.8A10 10 0 0 1 12 5c6.5 0 10 7 10 7a19 19 0 0 1-2.25 3.2M10 10a3 3 0 0 0 4 4"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3M12 15v2"/>',
  user: '<circle cx="12" cy="7.5" r="4.3"/><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
};
export function icon(name) {
  return `<svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${symbols[name]}</svg>`;
}

export function usernameField(value, signup) {
  return `<label class="entry-field"><span>نام کاربری</span>
    <span class="entry-input">${icon('user')}<input name="username" autocomplete="username" dir="ltr" spellcheck="false"
      autocapitalize="none" maxlength="30" value="${escapeHtml(value)}" placeholder="username" required></span>
    ${signup ? '<small>۳ تا ۳۰ نویسه، با حروف انگلیسی و اعداد. نقطه، خط تیره و زیرخط هم مجازند.</small>' : ''}</label>`;
}

export function passwordField(signup) {
  return `<div class="entry-field"><label for="entry-password">رمز عبور</label>
    <div class="entry-input">${icon('lock')}<input id="entry-password" name="password" dir="ltr"
      type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" placeholder="••••••••"
      maxlength="128" required>
    <button class="entry-reveal" type="button" aria-label="نمایش رمز عبور" aria-controls="entry-password">${icon('eye')}</button></div>
    ${signup ? '<small>حداقل ۱۰ نویسه انتخاب کن.</small>' : ''}</div>`;
}

export function welcome() {
  return `<div class="entry-welcome">
    <h1>از زبان تا پذیرش،<br><em><span>کنارت<svg viewBox="0 0 160 19" aria-hidden="true" preserveAspectRatio="none">
      <path d="M2 15C35 2 112-3 157 6c5 1 2 5-3 5C99 8 54 10 4 18c-4 .5-5-2-2-3Z" fill="#efb43e"/>
    </svg></span> هستیم</em></h1>
    <p>با مسیرا برای آیلتس یا تافل آماده شو و قدم‌به‌قدم برای پذیرش تحصیلی برنامه‌ریزی کن.</p>
    <div class="entry-actions">
      <button class="entry-btn entry-primary" data-screen="signup">ثبت‌نام در مسیرا ${icon('arrow')}</button>
      <button class="entry-btn entry-secondary" data-screen="login">ورود به حساب کاربری</button>
    </div>
  </div>`;
}

const info = {
  help: ['راهنما', `
    <h3>چطور شروع کنم؟</h3><p>«ثبت‌نام در مسیرا» رو بزن. نامت رو به انگلیسی بنویس، شماره همراهت رو وارد کن و یک نام کاربری و رمز عبور بساز.</p>
    <h3>می‌تونم فقط زبان رو انتخاب کنم؟</h3><p>بله. موقع ثبت‌نام می‌تونی آمادگی آزمون، مهاجرت تحصیلی یا هر دو رو انتخاب کنی. رزومه فقط برای مسیر مهاجرت لازمه.</p>
    <h3>قبلاً ثبت‌نام کردم</h3><p>از «ورود به حساب کاربری» با نام کاربری و رمز عبورت وارد شو. نام کاربری با شماره همراه فرق داره.</p>`],
  about: ['دربارهٔ مسیرا', `<p>مسیرا برای برنامه‌ریزی مطالعهٔ زبان و آماده شدن برای مهاجرت تحصیلی طراحی شده. می‌تونی برای آزمون زبانت هدف تعیین کنی و روزهای مطالعه، رشته و مقصد تحصیلی‌ات رو مشخص کنی.</p>`],
  privacy: ['حریم خصوصی', `<p>نام، شماره همراه و اطلاعات مسیرت برای ساخت حساب و تنظیم برنامه در سرور ذخیره می‌شن. اگر مهاجرت تحصیلی رو انتخاب کنی، رزومه و اطلاعات مالی هم بخشی از پرونده‌ات می‌شن.</p>
    <p>برای حفظ نشست از کوکی استفاده می‌کنیم. رمز عبور به‌صورت هش‌شده ذخیره می‌شه. روی دستگاه مشترک، بعد از کار از حسابت خارج شو.</p>`],
};

export function showInfo(key) {
  const [title, body] = info[key];
  const dialog = document.createElement('dialog');
  dialog.className = 'entry-dialog';
  dialog.setAttribute('aria-labelledby', 'entry-info-title');
  dialog.innerHTML = `<header><h2 id="entry-info-title">${title}</h2>
    <button autofocus aria-label="بستن">${icon('close')}</button></header>${body}`;
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
}
