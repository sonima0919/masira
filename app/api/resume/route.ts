import {env} from 'cloudflare:workers';
import {context,json,failure} from '../../../lib/api';
import {readResume,saveResume,resumeMetadata,downloadResume,deleteResume,assertResumeOrigin} from '../../../lib/resumes.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){try{const {user,db}=await context();return new URL(request.url).searchParams.get('download')==='1'?await downloadResume(db,env.BUCKET,user):json({resume:await resumeMetadata(db,user)});}catch(e){return failure(e);}}
export async function PUT(request:Request){try{const {user,db}=await context();assertResumeOrigin(request);const file=await readResume(request);return json({resume:await saveResume(db,env.BUCKET,user,file)});}catch(e){return failure(e);}}
export async function DELETE(request:Request){try{const {user,db}=await context();assertResumeOrigin(request);await deleteResume(db,env.BUCKET,user);return json({deleted:true});}catch(e){return failure(e);}}
