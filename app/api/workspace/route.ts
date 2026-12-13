import {deletePracticeRecordings} from '../../../lib/practice-recordings.mjs';
import {deleteBookRecordings} from '../../../lib/book-recordings.mjs';
import {context,json,failure} from '../../../lib/api';
import {env} from 'cloudflare:workers';
import {deleteResume} from '../../../lib/resumes.mjs';
import {assertSameOrigin,readBody,registerWorkspace,putWorkspace,deleteWorkspace} from '../../../lib/workspace.mjs';
export const dynamic='force-dynamic';
export async function POST(request:Request){try{const {user,db}=await context();assertSameOrigin(request);const body=await readBody(request);return json(await registerWorkspace(db,user,body.profile),201);}catch(e){return failure(e);}}
export async function PUT(request:Request){try{const {user,db}=await context();assertSameOrigin(request);const body=await readBody(request);return json(await putWorkspace(db,user,body.state,body.revision));}catch(e){return failure(e);}}
export async function DELETE(request:Request){try{const {user,db}=await context();assertSameOrigin(request);await deleteResume(db,env.BUCKET,user);await deletePracticeRecordings(db,env.BUCKET,user);await deleteBookRecordings(db,env.BUCKET,user);await deleteWorkspace(db,user);return json({deleted:true});}catch(e){return failure(e);}}
