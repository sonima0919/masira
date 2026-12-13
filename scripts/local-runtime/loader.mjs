import {readFile,access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {stripTypeScriptTypes} from 'node:module';
const bindings={
 'cloudflare:workers':new URL('./env.mjs',import.meta.url).href,
 'next/headers':new URL('./request-context.mjs',import.meta.url).href,
 'next/navigation':new URL('./request-context.mjs',import.meta.url).href
};
export async function resolve(specifier,context,nextResolve){
 if(bindings[specifier])return {url:bindings[specifier],shortCircuit:true};
 try{return await nextResolve(specifier,context);}catch(error){
  if(!specifier.startsWith('.')||!context.parentURL?.startsWith('file:'))throw error;
  const source=new URL(specifier,context.parentURL);
  const candidates=/\.mjs$/.test(source.pathname)?[source.href.replace(/\.mjs$/,'.mts')]:/\.[a-z]+$/i.test(source.pathname)?[]:['.ts','.mts','.mjs','.js','/index.ts'].map(ext=>source.href+ext);
  for(const url of candidates){try{await access(fileURLToPath(url));return {url,shortCircuit:true};}catch{}}
  throw error;
 }
}
export async function load(url,context,nextLoad){
 if(/\.(?:ts|mts)$/.test(new URL(url).pathname)){
  const source=await readFile(fileURLToPath(url),'utf8');
  return {format:'module',source:stripTypeScriptTypes(source,{mode:'strip',sourceUrl:url}),shortCircuit:true};
 }
 return nextLoad(url,context);
}
