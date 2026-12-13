import {env} from 'cloudflare:workers';
import {context,json,failure} from '../../../../lib/api';
import {AppError,assertSameOrigin,readBody} from '../../../../lib/workspace.mjs';
import {trialReport} from '../../../../lib/ai-provider.mjs';
export const dynamic='force-dynamic';
export async function POST(request:Request){try{await context();assertSameOrigin(request);await readBody(request,1000);if(env.AI_TRIAL_ENABLED!=='true')throw new AppError(404,'حالت آزمایشی فعال نیست.');return json({report:trialReport(),persisted:false});}catch(error){return failure(error);}}
