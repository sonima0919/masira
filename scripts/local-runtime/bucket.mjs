import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readFile,writeFile,rename,unlink,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {join} from 'node:path';
import {Readable} from 'node:stream';
const digest=value=>createHash('sha256').update(value).digest('hex');
const discard=async file=>{try{await unlink(file);}catch(error){if(error.code!=='ENOENT')throw error;}};
export class LocalBucket{
 constructor(directory){this.directory=directory;}
 location(key){if(typeof key!=='string'||!key||key.length>2048||/[\x00-\x1f]/.test(key))throw new TypeError('Invalid object key');const hash=digest(key);return {hash,directory:join(this.directory,hash.slice(0,2)),metadata:join(this.directory,hash.slice(0,2),hash+'.json')};}
 async metadata(key){const location=this.location(key);try{const data=JSON.parse(await readFile(location.metadata,'utf8'));if(!/^[a-f0-9]{64}\.[a-f0-9-]{36}\.bin$/.test(data.blob))throw new Error('Invalid stored object');return {...data,...location,path:join(location.directory,data.blob)};}catch(error){if(error.code==='ENOENT')return null;throw error;}}
 async put(key,value,options={}){
  const location=this.location(key);let bytes;
  if(typeof value==='string')bytes=Buffer.from(value);
  else if(value instanceof ArrayBuffer)bytes=Buffer.from(value);
  else if(ArrayBuffer.isView(value))bytes=Buffer.from(value.buffer,value.byteOffset,value.byteLength);
  else if(value?.arrayBuffer)bytes=Buffer.from(await value.arrayBuffer());
  else if(value?.getReader){const chunks=[];let size=0;for await(const chunk of value){size+=chunk.byteLength;if(size>64*1024*1024)throw new Error('Object exceeds local upload limit');chunks.push(Buffer.from(chunk));}bytes=Buffer.concat(chunks);}
  else throw new TypeError('Unsupported upload body');
  if(bytes.length>64*1024*1024)throw new Error('Object exceeds local upload limit');
  await mkdir(location.directory,{recursive:true,mode:0o700});
  const old=await this.metadata(key),blob=location.hash+'.'+randomUUID()+'.bin',metadata={blob,size:bytes.length,etag:digest(bytes),uploaded:new Date().toISOString(),httpMetadata:{}};
  for(const field of ['contentType','contentDisposition','contentEncoding','contentLanguage','cacheControl'])if(typeof options.httpMetadata?.[field]==='string')metadata.httpMetadata[field]=options.httpMetadata[field];
  const temporary=location.metadata+'.'+randomUUID()+'.tmp';
  try{await writeFile(join(location.directory,blob),bytes,{mode:0o600,flag:'wx'});await writeFile(temporary,JSON.stringify(metadata),{mode:0o600,flag:'wx'});await rename(temporary,location.metadata);}
  catch(error){await discard(temporary);await discard(join(location.directory,blob));throw error;}
  if(old)await discard(old.path);
  return {key,size:metadata.size,etag:metadata.etag,httpEtag:'"'+metadata.etag+'"'};
 }
 async get(key,options={}){
  const metadata=await this.metadata(key);if(!metadata)return null;
  try{await stat(metadata.path);}catch(error){if(error.code==='ENOENT')return null;throw error;}
  const start=options.range?.suffix!==undefined?Math.max(0,metadata.size-Number(options.range.suffix)):Number(options.range?.offset||0);
  const length=options.range?.length===undefined?metadata.size-start:Number(options.range.length);
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(length)||start<0||length<0||start>metadata.size)throw new RangeError('Invalid object range');
  const end=Math.min(metadata.size-1,start+length-1),actualLength=Math.max(0,end-start+1);
  return {key,size:metadata.size,etag:metadata.etag,httpEtag:'"'+metadata.etag+'"',uploaded:new Date(metadata.uploaded),httpMetadata:metadata.httpMetadata,
   range:options.range?{offset:start,length:actualLength}:undefined,
   body:actualLength?Readable.toWeb(createReadStream(metadata.path,{start,end})):new ReadableStream({start(controller){controller.close();}}),
   async arrayBuffer(){const bytes=await readFile(metadata.path);return bytes.buffer.slice(bytes.byteOffset+start,bytes.byteOffset+start+actualLength);},
   writeHttpMetadata(headers){for(const [key,value] of Object.entries(metadata.httpMetadata)){const names={contentType:'Content-Type',contentDisposition:'Content-Disposition',contentEncoding:'Content-Encoding',contentLanguage:'Content-Language',cacheControl:'Cache-Control'};if(names[key])headers.set(names[key],value);}}
  };
 }
 async head(key){const object=await this.get(key);if(object){object.body.cancel();delete object.body;}return object;}
 async delete(keys){for(const key of Array.isArray(keys)?keys:[keys]){const object=await this.metadata(key);if(!object)continue;await discard(object.metadata);await discard(object.path);}}
}
