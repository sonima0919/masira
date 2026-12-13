import {freshState} from './core.mjs';
import {panelError, signupPanels} from './flow.mjs';
import {includesLanguage, includesMigration, selectedProfile, SERVICES} from './onboarding.mjs';
import {bindSignup, readSignup, signupStep} from './signup.mjs';
import {escapeHtml, icon, passwordField, showInfo, usernameField, welcome} from './entry-ui.mjs';

const root = document.getElementById('app');
const demo = new URLSearchParams(location.search).has('demo');
const account = {mode: 'choose', demo};
const number = value => value.toLocaleString('fa-IR', {useGrouping:false});
let draft;
let step = 0;
let busy = false;

function newDraft() {
  return {
    profile: {...freshState().profile, service:'', levelMethod:''},
    credentials: {username:'', password:''},
    resume: null,
  };
}

function login() {
  return `<h1>خوش برگشتی!</h1>
    <p>برای ورود به مسیرا نام کاربری و رمز عبورت رو وارد کن.</p>
    <form method="post" novalidate>
      ${usernameField('', false)}
      ${passwordField(false)}
      <button class="entry-btn entry-primary" type="submit">ورود به حساب ${icon('arrow')}</button>
    </form>
    <p class="entry-switch">هنوز حساب نداری؟ <button data-screen="signup">ثبت‌نام کن</button></p>`;
}

function signup() {
  const panels = signupPanels(draft.profile);
  const panel = panels[step];
  const {title, subtitle, html} = signupStep(panel, draft);
  // Only after choosing a goal do we know how many steps are required.
  const final = step >= 3 && step === panels.length - 1;
  return `<div class="entry-progress">ثبت‌نام · مرحلهٔ ${number(step+1)}${step >= 3 ? ' از ' + number(panels.length) : ''}</div>
    <h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ''}
    <form method="post" novalidate data-panel="${panel}">
      ${html}
      <button class="entry-btn entry-primary" type="submit">${final ? 'تکمیل ثبت‌نام' : 'ادامه'} ${icon('arrow')}</button>
    </form>
    ${step === 0 ? '<p class="entry-switch">قبلاً ثبت‌نام کردی؟ <button data-screen="login">وارد شو</button></p>' : ''}`;
}

function signedIn() {
  const profile = account.workspace?.state?.profile;
  return `<div class="entry-success">${icon('check')}</div>
    <h1>به مسیرا خوش اومدی!</h1>
    <p>وارد حساب <bdi>${escapeHtml(account.user.displayName || account.user.username)}</bdi> شدی.</p>
    ${profile ? `<dl class="entry-summary">
      <div><dt>مسیر من</dt><dd>${escapeHtml(SERVICES[profile.service])}</dd></div>
      ${includesLanguage(profile.service) ? `<div><dt>آزمون</dt><dd dir="ltr">${escapeHtml(profile.exam)}</dd></div>` : ''}
      ${includesMigration(profile.service) ? `<div><dt>مقصد</dt><dd>${escapeHtml(profile.country)}</dd></div>` : ''}
    </dl>` : ''}
    <button class="entry-btn entry-secondary" data-logout>خروج از حساب</button>`;
}

function renderAuth(focus = true) {
  const {mode} = account;
  const titles = {choose:'زبان و پذیرش تحصیلی', login:'ورود', signup:'ثبت‌نام', signedIn:'حساب کاربری'};
  document.title = 'مسیرا | ' + titles[mode];
  const isForm = mode === 'login' || mode === 'signup';
  const content = {choose: welcome, login, signup, signedIn}[mode]();
  document.body.classList.add('auth-only');
  root.innerHTML = `
    <div class="entry-page" data-mode="${mode}">
      <header class="entry-head">
        <div class="entry-logo"><img src="/assets/masira.svg" width="48" height="46" alt="">مسیرا</div>
        <button class="entry-help" data-info="help">${icon('help')} راهنما</button>
      </header>
      <div class="entry-landscape" aria-hidden="true">
        <img src="/assets/campus.webp" class="entry-campus" alt="" fetchpriority="high">
        <img src="/assets/flight.svg" class="entry-flight" alt="">
      </div>
      <main id="main" class="entry-content" tabindex="-1">
        ${isForm ? `<button class="entry-back" data-back>${icon('back')} بازگشت</button>` : ''}
        ${demo && isForm ? '<p class="entry-demo">پیش‌نمایش · از اطلاعات واقعی استفاده نکن.</p>' : ''}
        ${content}
        <div class="entry-message" tabindex="-1" role="alert"></div>
      </main>
      <footer class="entry-foot">
        <button data-info="about">دربارهٔ مسیرا</button>
        <button data-info="privacy">حریم خصوصی</button>
        <span>© ${number(new Date().getFullYear())} مسیرا</span>
      </footer>
    </div>`;
  if (isForm) {
    const submit = root.querySelector('button[type="submit"]');
    submit.before(root.querySelector('.entry-message'));
  }
  if (mode === 'signup') {
    const form = root.querySelector('form');
    if (form.dataset.panel === 'credentials') form.elements.password.value = draft.credentials.password;
    bindSignup(form, draft);
  }
  if (focus) {
    root.querySelector('main').focus({preventScroll: true});
    window.scrollTo({top: 0, behavior:'instant'});
  }
}

function showError(message) {
  const alert = root.querySelector('.entry-message');
  alert.textContent = message;
  alert.focus();
}

root.addEventListener('input', () => {
  root.querySelector('.entry-message').textContent = '';
});

function navigate(mode, index = 0) {
  if (mode !== 'signup') draft = null;
  else if (!draft) draft = newDraft();
  account.mode = mode;
  step = index;
  renderAuth();
}

async function request(payload, file) {
  if (demo) throw new Error('ورود و ساخت حساب در پیش‌نمایش غیرفعال است.');
  const options = {cache:'no-store', signal: AbortSignal.timeout(20000)};
  if (payload) {
    options.method = 'POST';
    if (file) {
      options.body = new FormData();
      options.body.set('data', JSON.stringify(payload));
      options.body.set('resume', file);
    } else {
      options.headers = {'Content-Type':'application/json'};
      options.body = JSON.stringify(payload);
    }
  }
  let response, data;
  try {
    response = await fetch(payload ? '/api/auth' : '/api/session?account=1', options);
    data = await response.json();
  } catch {
    throw new Error('ارتباط با مسیرا برقرار نشد. اتصال اینترنت رو بررسی کن و دوباره تلاش کن.');
  }
  if (!response.ok) {
    const error = new Error(data.error || 'درخواست انجام نشد. دوباره تلاش کن.');
    error.code = data.code;
    throw error;
  }
  return data;
}

async function authenticate(payload, file) {
  if (busy) return;
  busy = true;
  const target = root.querySelector('button[type="submit"], [data-logout]');
  target.disabled = true;
  target.setAttribute('aria-busy','true');
  root.querySelector('.entry-message').textContent = '';
  try {
    const data = await request(payload, file);
    if (payload.action === 'logout') {
      account.user = account.workspace = null;
      navigate('choose');
    } else {
      const session = data.workspace ? data : await request();
      if (!session.user) throw new Error('نشست برقرار نشد. تنظیمات کوکی مرورگرت رو بررسی کن.');
      account.user = session.user;
      account.workspace = session.workspace;
      navigate('signedIn');
    }
  } catch (error) {
    if (error.code === 'username_taken') navigate('signup', 1);
    showError(error.message);
  } finally {
    busy = false;
    target.disabled = false;
    target.removeAttribute('aria-busy');
  }
}

root.addEventListener('submit', event => {
  event.preventDefault();
  if (busy) return;
  const form = event.target;
  if (account.mode === 'login') {
    const {username, password} = Object.fromEntries(new FormData(form));
    if (!username.trim() || !password) return showError('نام کاربری و رمز عبور رو وارد کن.');
    return authenticate({action:'login', username, password});
  }
  readSignup(form, draft);
  const {profile, credentials, resume} = draft;
  const error = panelError(form.dataset.panel, profile, credentials, Boolean(resume));
  if (error) return showError(error);
  if (step + 1 < signupPanels(profile).length) return navigate('signup', step + 1);
  authenticate({action:'signup', ...credentials, profile:selectedProfile(profile)}, includesMigration(profile.service) ? resume : null);
});

root.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || busy) return;
  if (button.dataset.info) showInfo(button.dataset.info);
  if (button.dataset.screen) navigate(button.dataset.screen);
  if (button.hasAttribute('data-logout')) authenticate({action:'logout'});
  if (button.hasAttribute('data-back')) {
    if (step === 0) return navigate('choose');
    readSignup(root.querySelector('form'), draft);
    navigate('signup', step - 1);
  }
  if (button.classList.contains('entry-reveal')) {
    const input = document.getElementById('entry-password');
    const reveal = input.type === 'password';
    input.type = reveal ? 'text' : 'password';
    button.setAttribute('aria-label', reveal ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور');
    button.innerHTML = icon(reveal ? 'hidden' : 'eye');
  }
});

async function bootstrap() {
  renderAuth(false);
  if (demo) return;
  try {
    const session = await request();
    if (session.user && account.mode === 'choose' && !busy) {
      account.user = session.user;
      account.workspace = session.workspace;
      navigate('signedIn');
    }
  } catch {
    // The entry screen stays usable while offline. Form submissions surface connection errors.
  }
}

bootstrap();
