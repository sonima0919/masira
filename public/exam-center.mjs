import {hasPracticeAnswer, sectionParts} from './practice-core.mjs';

export const EXAM_SKILL_ORDER = ['listening', 'reading', 'writing', 'speaking'];
export const EXAM_QUESTION_TYPES = {
  choice:'Multiple choice', multi:'Choose multiple answers', text:'Completion',
  matching:'Matching', tfng:'True / False / Not Given', ynng:'Yes / No / Not Given',
  order:'Ordering', writing:'Writing', speaking:'Speaking'
};

export function attemptsForExam(paper, attempts = []) {
  return attempts.filter(a => a.examId ? a.examId === paper.id : a.title === paper.title)
    .sort((a,b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
}

export function skillState(paper, skill, attempts = []) {
  const section = paper.sections.find(s => s.skill === skill);
  if (!section) return {available:false, answered:0, count:0, percent:0, status:'unavailable'};
  for (const attempt of attemptsForExam(paper, attempts)) {
    const saved = attempt.skills?.find(s => s.skill === skill);
    if (!saved || !saved.finished && saved.started === false) continue;
    const count = Math.max(0, Number(section.count) || 0), partial = Number(saved.count) !== count;
    const answered = Math.max(0, Math.min(count, Number(saved.answered) || 0));
    return {...saved, available:true, attemptId:attempt.id, count, answered, partial,
      percent:count ? Math.round(answered / count * 100) : 0,
      status:saved.finished && !partial ? 'complete' : 'active'};
  }
  return {available:true, answered:0, count:section.count, percent:0, status:'new'};
}

export function filterExamCatalog(exams, attempts, filters = {}) {
  const digits = value => String(value).replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const query = digits(filters.query || '').trim().toLowerCase();
  return exams.filter(p => {
    const history = attemptsForExam(p, attempts);
    const status = history.some(a => a.current < a.total) ? 'active' : history.length ? 'complete' : 'new';
    return (!query || digits([p.title,p.collection,p.id].join(' ')).toLowerCase().includes(query)) &&
      (!filters.skill || filters.skill === 'all' || p.sections.some(s => s.skill === filters.skill)) &&
      (!filters.collection || filters.collection === 'all' || p.collection === filters.collection) &&
      (!filters.status || filters.status === 'all' || filters.status === status);
  });
}

export function selectedExamSections(paper, skill = '', adjustment = 0) {
  const selected = skill === 'speaking-short' ? 'speaking' : skill;
  const delta = [-10,-5,0,5,10].includes(Number(adjustment)) ? Number(adjustment) * 60 : 0;
  return paper.sections.filter(s => !selected || s.skill === selected).map(s => ({...s,
    seconds:Math.max(30,Math.min(7200,skill === 'speaking-short' ? 180 :
      s.seconds + (s.skill === 'speaking' && paper.exam.startsWith('IELTS') ? 0 : delta)))
  }));
}

export function preflightSteps(paper, skill = '') {
  const sections = selectedExamSections(paper, skill);
  return ['identity', ...(sections.some(s => ['listening','speaking'].includes(s.skill)) ? ['sound'] : []), 'instructions'];
}

export function personalExamStatistics(paper, attempts = []) {
  const history = attemptsForExam(paper, attempts);
  return {attempts:history.length, completed:history.filter(a => a.current >= a.total).length,
    active:history.filter(a => a.current < a.total).length,
    skills:paper.sections.map(section => {
      const finished = history.flatMap(a => (a.skills || []).filter(s => s.skill === section.skill && s.finished && (s.count == null || s.count === section.count)));
      const graded = finished.filter(s => Number.isFinite(s.score));
      const objective = finished.filter(s => Number.isFinite(s.correct) && s.total > 0);
      return {skill:section.skill, attempts:finished.length, graded:graded.length,
        latestScore:graded[0]?.score ?? null, latestScale:graded[0]?.scale || '',
        bestScore:graded.length ? Math.max(...graded.map(s => s.score)) : null,
        correct:objective.reduce((n,s) => n+s.correct,0), total:objective.reduce((n,s) => n+s.total,0)};
    })};
}

// Called only with a finished section returned by the server. No private bank is imported here.
export function examReviewRows(section, result) {
  const parts = sectionParts(section);
  return (result?.details || []).map((answer,index) => {
    const question = section.questions.find(q => q.id === answer.id);
    return {...answer, number:index+1, type:EXAM_QUESTION_TYPES[question?.type] || 'Question',
      part:parts.find(p => p.questionIds.includes(answer.id))?.title || section.title,
      answered:hasPracticeAnswer(answer.selected)};
  });
}

export function reviewBreakdown(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.part)) groups.set(row.part,{title:row.part,total:0,answered:0,correct:0});
    const group = groups.get(row.part); group.total++; group.answered += Number(row.answered); group.correct += Number(row.correct);
  }
  return [...groups.values()];
}
