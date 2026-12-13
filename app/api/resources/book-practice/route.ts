import {env} from 'cloudflare:workers';
import {context, failure, json} from '../../../../lib/api';
import {AppError, assertSameOrigin, getWorkspace, readBody} from '../../../../lib/workspace.mjs';
import {includesLanguage} from '../../../../public/onboarding.mjs';
import {assessmentConfiguration} from '../../../../lib/ai-provider.mjs';
import {withModelQuota} from '../../../../lib/model-usage.mjs';
import {checkBookAnswer, bookTranscript, gradeBookResponse} from '../../../../lib/book-practice.mjs';

export const dynamic = 'force-dynamic';

async function learner() {
 const {user, db} = await context();
 const workspace = await getWorkspace(db,user);
 if (!workspace || !includesLanguage(workspace.state.profile.service)) {
  throw new AppError(403,'این تمرین برای حساب فعلی در دسترس نیست.','book_practice_forbidden');
 }
 return {user,db};
}

export async function GET(request:Request) {
 try {
  await learner();
  const {searchParams} = new URL(request.url);
  return json(bookTranscript(searchParams.get('book')??'mindset-foundation',Number(searchParams.get('page')),searchParams.get('track')));
 } catch (error) {
  return failure(error);
 }
}

export async function POST(request:Request) {
 try {
  assertSameOrigin(request);
  const {user,db} = await learner();
  const {id,answer} = await readBody(request,62000);
  return json(await checkBookAnswer({
   id, answer,
   runOpen: input => withModelQuota(db,user,'book-practice:'+id,() => gradeBookResponse(input,assessmentConfiguration(env)))
  }));
 } catch (error) {
  return failure(error);
 }
}
