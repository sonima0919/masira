import {context,json,failure} from '../../../lib/api';
import {getWorkspace,AppError} from '../../../lib/workspace.mjs';
import {includesLanguage} from '../../../public/onboarding.mjs';
import {publishedResources} from '../../../lib/resource-library.mjs';
export const dynamic='force-dynamic';
export async function GET(){try{const {user,db}=await context(),workspace=await getWorkspace(db,user);if(!workspace)throw new AppError(403,'ابتدا ثبت‌نام را کامل کن.');const profile=workspace.state.profile;return json({entries:includesLanguage(profile.service)?await publishedResources(db,profile.exam):[],exam:profile.exam});}catch(error){return failure(error);}}
