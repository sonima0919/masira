import { WEEKDAYS } from './core.mjs';
import { SERVICES, LEVEL_METHODS, SELF_LEVELS } from './onboarding.mjs';
import { EXAMS, examInfo, scoreInfo } from './exams.mjs';
import { COUNTRIES, countryInfo, countryCurrency, currencyName, budgetNumber } from './countries.mjs';
import { escapeHtml as esc, passwordField, usernameField } from './entry-ui.mjs';

const degrees = { bachelor: 'کارشناسی', master: 'کارشناسی ارشد', phd: 'دکترا' };
const number = value => Number(value).toLocaleString('fa-IR');

function field(label, control, hint = '') {
  return `<label class="entry-field"><span>${label}</span>${control}${hint ? `<small>${hint}</small>` : ''}</label>`;
}

function options(items, selected) {
  return Object.entries(items).map(([key, label]) =>
    `<option value="${esc(key)}"${selected === key ? ' selected' : ''}>${esc(label)}</option>`
  ).join('');
}

function choices(name, label, items, selected) {
  return `<div class="entry-options" role="radiogroup" aria-label="${label}">
    ${Object.entries(items).map(([value, text]) => `<label class="entry-option">
      <input type="radio" name="${name}" value="${esc(value)}"${selected === value ? ' checked' : ''}>
      <span>${esc(text)}</span></label>`).join('')}
  </div>`;
}

function scoreScales(exam) {
  return Object.fromEntries(Object.entries(examInfo(exam).scales).map(([key, scale]) => [key, scale.label]));
}

function scoreRange({ min, max }) {
  return `بین ${number(min)} و ${number(max)}`;
}

function duration(minutes) {
  const hours = Math.floor(minutes / 60);
  return [hours && `${number(hours)} ساعت`, minutes % 60 && `${number(minutes % 60)} دقیقه`].filter(Boolean).join(' و ');
}

export function signupStep(panel, { profile: p, credentials, resume }) {
  switch (panel) {
    case 'identity': return {
      title: 'ساخت حساب کاربری',
      subtitle: 'نام و نام خانوادگی‌ات رو با حروف انگلیسی بنویس.',
      html: field('نام و نام خانوادگی', `<input name="name" autocomplete="name" dir="ltr" maxlength="100" placeholder="Nima Ahmadi" value="${esc(p.name)}">`) +
        field('شماره همراه', `<input name="phone" type="tel" autocomplete="tel" dir="ltr" maxlength="25" placeholder="۰۹۱۲۳۴۵۶۷۸۹" value="${esc(p.phone)}">`)
    };
    case 'credentials': return {
      title: 'اطلاعات ورود',
      subtitle: 'برای ورود به مسیرا نام کاربری و رمز عبور انتخاب کن.',
      html: usernameField(credentials.username, true) + passwordField(true)
    };
    case 'goal': return {
      title: 'چه هدفی داری؟',
      subtitle: 'سؤال‌های بعدی به انتخابت بستگی دارن.',
      html: choices('service', 'هدف', SERVICES, p.service)
    };
    case 'exam': return {
      title: 'آزمون و نمرهٔ هدف',
      subtitle: 'برای کدوم آزمون آماده می‌شی؟',
      html: field('آزمون', `<select name="exam" dir="ltr">${options(Object.fromEntries(EXAMS.map(exam => [exam, exam])), p.exam)}</select>`) +
        field('مقیاس نمره', `<select name="scoreScale">${options(scoreScales(p.exam), p.scoreScale)}</select>`) +
        field('نمرهٔ هدف', `<input name="target" inputmode="decimal" dir="ltr" maxlength="6" value="${esc(p.target)}" placeholder="${scoreInfo(p).example}">`, scoreRange(scoreInfo(p)))
    };
    case 'study': return {
      title: 'زمان مطالعه',
      subtitle: 'روزهای مطالعه و وقتی رو که هر روز داری مشخص کن.',
      html: field(`مطالعهٔ روزانه · <b>${duration(p.dailyMinutes)}</b>`,
        `<input type="range" min="15" max="600" step="5" name="dailyMinutes" value="${Number(p.dailyMinutes)}" aria-valuetext="${duration(p.dailyMinutes)}">`) +
        `<div class="entry-options entry-days" role="group" aria-label="روزهای مطالعه">
          ${WEEKDAYS.map(({id, label}) => `<label class="entry-option">
            <input type="checkbox" name="studyDays" value="${id}"${p.studyDays.includes(id) ? ' checked' : ''}>
            <span>${label}</span></label>`).join('')}
        </div>`
    };
    case 'level': return {
      title: 'سطح زبانت رو می‌دونی؟',
      subtitle: 'برای تنظیم برنامهٔ مطالعه، روش تعیین سطح رو انتخاب کن.',
      html: choices('levelMethod', 'روش تعیین سطح', LEVEL_METHODS, p.levelMethod) +
        field('سطح تقریبی زبان', `<select name="selfLevel">${options({ '': 'انتخاب سطح', ...SELF_LEVELS }, p.selfLevel)}</select>`)
    };
    case 'degree': return {
      title: 'مقطع و رشته',
      subtitle: 'برای چه مقطع و رشته‌ای می‌خوای پذیرش بگیری؟',
      html: field('مقطع تحصیلی', `<select name="degree">${options(degrees, p.degree)}</select>`) +
        field('رشتهٔ مورد نظر', `<input name="field" dir="auto" maxlength="1000" placeholder="مثلاً علوم کامپیوتر" value="${esc(p.field)}">`)
    };
    case 'background': return {
      title: 'تجربه‌ها و علاقه‌ها',
      subtitle: 'از تخصص، تجربهٔ کاری یا زمینهٔ پژوهشی مورد علاقه‌ات بگو.',
      html: field('حوزهٔ تخصصی و تجربه‌ها', `<textarea dir="auto" rows="5" name="research" maxlength="10000">${esc(p.research)}</textarea>`)
    };
    case 'destination': return {
      title: 'مقصد تحصیلی',
      subtitle: 'اسم یک کشور رو به فارسی یا انگلیسی جست‌وجو کن.',
      html: field('کشور مقصد', `<input name="country" list="entry-countries" autocomplete="off" dir="auto" placeholder="مثلاً کانادا" value="${esc(p.country)}">`) +
        `<datalist id="entry-countries">${COUNTRIES.map(c => `<option value="${esc(c.name)}" label="${esc(c.english)}"></option>`).join('')}</datalist>`
    };
    case 'finances': return {
      title: 'بودجهٔ تحصیل',
      subtitle: `مبلغ‌ها رو به ${esc(currencyName(p.budgetCurrency))} بنویس. می‌تونی صفر هم وارد کنی.`,
      html: field('توان پرداخت شهریهٔ سالانه', `<input name="budget" dir="ltr" inputmode="decimal" maxlength="24" value="${esc(p.budget)}">`) +
        field('تمکن مالی قابل ارائه به سفارت', `<input name="visaFunds" dir="ltr" inputmode="decimal" maxlength="24" value="${esc(p.visaFunds)}">`)
    };
    case 'resume': return {
      title: 'رزومهٔ تحصیلی',
      subtitle: 'فایل رزومه رو انتخاب کن یا متنش رو اینجا بنویس.',
      html: field('فایل رزومه', '<input type="file" name="resume" accept=".pdf,.txt,application/pdf,text/plain">', 'PDF تا ۵ مگابایت یا TXT تا ۲۵۰ کیلوبایت') +
        `<div class="entry-attachment"><bdi>${esc(resume?.name || '')}</bdi>
          <button type="button" class="entry-remove">حذف فایل</button></div>` +
        field('متن رزومه', `<textarea dir="auto" name="cv" rows="5" maxlength="50000">${esc(p.cv)}</textarea>`, 'حداقل ۸۰ نویسه')
    };
    default: throw new Error('Unknown registration step');
  }
}

export function bindSignup(form, draft) {
  const fields = form.elements;
  switch (form.dataset.panel) {
    case 'exam': {
      const { exam, scoreScale, target } = fields;
      const updateScale = () => {
        const info = scoreInfo({ exam: exam.value, scoreScale: scoreScale.value });
        scoreScale.closest('label').hidden = scoreScale.options.length === 1;
        target.placeholder = info.example;
        target.closest('label').querySelector('small').textContent = scoreRange(info);
      };
      exam.onchange = () => {
        const previous = scoreScale.value;
        scoreScale.innerHTML = options(scoreScales(exam.value), examInfo(exam.value).defaultScale);
        if (previous !== scoreScale.value) target.value = '';
        updateScale();
      };
      scoreScale.onchange = () => { target.value = ''; updateScale(); };
      updateScale();
      break;
    }
    case 'study': {
      const slider = fields.dailyMinutes;
      slider.oninput = () => {
        const value = duration(slider.valueAsNumber);
        slider.closest('label').querySelector('b').textContent = value;
        slider.setAttribute('aria-valuetext', value);
      };
      break;
    }
    case 'level': {
      const toggle = () => { fields.selfLevel.closest('label').hidden = fields.levelMethod.value !== 'known'; };
      for (const radio of fields.levelMethod) radio.onchange = toggle;
      toggle();
      break;
    }
    case 'resume': {
      const attachment = form.querySelector('.entry-attachment');
      const remove = attachment.querySelector('button');
      const update = () => {
        attachment.hidden = !draft.resume;
        attachment.querySelector('bdi').textContent = draft.resume?.name || '';
        fields.resume.closest('label').hidden = fields.cv.closest('label').hidden = !!draft.resume;
      };
      fields.resume.onchange = () => {
        const file = fields.resume.files[0];
        if (!file) return;
        const limit = /\.pdf$/i.test(file.name) ? 5 * 1024 * 1024 : /\.txt$/i.test(file.name) ? 250000 : 0;
        if (!limit || !file.size || file.size > limit) {
          fields.resume.value = '';
          fields.resume.setCustomValidity('یک فایل غیرخالی PDF تا ۵ مگابایت یا TXT تا ۲۵۰ کیلوبایت انتخاب کن.');
          fields.resume.reportValidity();
          return;
        }
        fields.resume.setCustomValidity('');
        draft.resume = file;
        update();
        remove.focus();
      };
      remove.onclick = () => {
        fields.resume.value = '';
        draft.resume = null;
        update();
        fields.resume.focus();
      };
      update();
    }
  }
}

export function readSignup(form, draft) {
  const data = new FormData(form);
  const p = draft.profile;
  switch (form.dataset.panel) {
    case 'identity':
      p.name = data.get('name').trim();
      p.phone = data.get('phone').trim();
      break;
    case 'credentials':
      draft.credentials.username = data.get('username').trim();
      draft.credentials.password = data.get('password');
      break;
    case 'goal':
      p.service = data.get('service') || '';
      break;
    case 'exam':
      p.exam = data.get('exam');
      p.scoreScale = data.get('scoreScale');
      p.target = budgetNumber(data.get('target'));
      break;
    case 'study':
      p.dailyMinutes = Number(data.get('dailyMinutes'));
      p.studyDays = data.getAll('studyDays').map(Number);
      break;
    case 'level':
      p.levelMethod = data.get('levelMethod') || '';
      p.selfLevel = data.get('selfLevel');
      break;
    case 'degree':
      p.degree = data.get('degree');
      p.field = data.get('field').trim();
      break;
    case 'background':
      p.research = data.get('research').trim();
      break;
    case 'destination': {
      p.country = data.get('country').trim();
      p.countryCode = countryInfo(p.country)?.code || '';
      const currency = countryCurrency(p.countryCode, p.budgetCurrency);
      if (currency && currency !== p.budgetCurrency) p.budget = p.visaFunds = '';
      if (currency) p.budgetCurrency = currency;
      break;
    }
    case 'finances':
      p.budget = budgetNumber(data.get('budget'));
      p.visaFunds = budgetNumber(data.get('visaFunds'));
      break;
    case 'resume':
      p.cv = draft.resume ? '' : data.get('cv').trim();
      break;
  }
}
