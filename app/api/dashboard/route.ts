import {context, failure, json} from '../../../lib/api';
import {AppError} from '../../../lib/workspace.mjs';
import {EXAMS} from '../../../public/exams.mjs';
import {EXAM_SKILL_ORDER} from '../../../public/exam-center.mjs';

export const dynamic = 'force-dynamic';

type SkillReport = {
  assessable?: boolean;
  cefr?: string;
  score?: number | null;
  objective?: {correct: number; total: number} | null;
};

const isLevel = (value: unknown): value is string => typeof value === 'string' && /^[ABC][12]$/.test(value);

export async function GET(request: Request) {
  try {
    const {db, user} = await context();
    const exam = new URL(request.url).searchParams.get('exam');
    if (!exam || !EXAMS.includes(exam)) throw new AppError(400, 'آزمون پروفایل معتبر نیست.');

    const [counts, entry] = await Promise.all([
      db.prepare(`SELECT count(*) AS total,
        coalesce(sum(current_section >= json_array_length(sections_json)), 0) AS completed
        FROM practice_attempts WHERE user_id = ?`).bind(user.userId).first<{total: number; completed: number}>(),
      db.prepare(`SELECT reports_json, updated_at FROM language_attempts
        WHERE user_id = ? AND exam = ? AND reports_json <> '{}'
        ORDER BY coalesce(json_extract(reports_json, '$.overall.cefr') IN ('A1','A2','B1','B2','C1','C2'), 0) DESC,
        updated_at DESC LIMIT 1`).bind(user.userId, exam).first<{reports_json: string; updated_at: string}>(),
    ]);

    const total = Number(counts?.total ?? 0);
    const completed = Number(counts?.completed ?? 0);
    const reports: Record<string, SkillReport | undefined> = entry ? JSON.parse(entry.reports_json) : {};
    const maxScore = exam === 'TOEFL iBT' ? 5 : 9;
    const skills = EXAM_SKILL_ORDER.flatMap(skill => {
      const report = reports[skill];
      if (!report) return [];
      const objective = report.objective;
      const marks = objective && Number.isInteger(objective.correct) && Number.isInteger(objective.total) &&
        objective.total > 0 && objective.correct >= 0 && objective.correct <= objective.total ?
        {correct: objective.correct, total: objective.total} : null;
      const score = report.assessable && typeof report.score === 'number' &&
        report.score >= 0 && report.score <= maxScore ? report.score : null;
      return [{skill, marks, score, maxScore, level: report.assessable && isLevel(report.cefr) ? report.cefr : ''}];
    });

    return json({attempts: {total, completed, inProgress: total - completed}, assessment: entry ? {
      level: isLevel(reports.overall?.cefr) ? reports.overall.cefr : '',
      updatedAt: entry.updated_at,
      skills,
    } : null});
  } catch (error) {
    return failure(error);
  }
}
