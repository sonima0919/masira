// Initialize a NEW local Wrangler D1 database. Never targets a remote database.
import {existsSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
const root=fileURLToPath(new URL('../',import.meta.url));
const config=resolve(root,'dist/server/wrangler.json');
const cli=resolve(root,'node_modules/wrangler/bin/wrangler.js');
if(!existsSync(config)||!existsSync(cli))throw new Error('Install dependencies and run pnpm build first.');
const files=readdirSync(resolve(root,'drizzle')).filter(name=>/^\d{4}_.+\.sql$/.test(name)).sort();
if(!files.length)throw new Error('No database migrations found.');
console.log('Applying schema to the LOCAL database only. Use a fresh local database.');
for(const file of files)execFileSync(process.execPath,[cli,'d1','execute','DB','--local','--config',config,'--file',resolve(root,'drizzle',file)],{cwd:root,stdio:'inherit'});
