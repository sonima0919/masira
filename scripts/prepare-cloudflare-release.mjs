import { readFile, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { STUDY_BOOKS } from '../public/study-books/catalog.mjs';

const { values } = parseArgs({
  options: {
    'database-id': { type: 'string' },
    'r2-bucket': { type: 'string' },
    'custom-domain': { type: 'boolean' },
    local: { type: 'boolean' },
  },
});
const local = values.local === true;
const developmentDatabaseId = '00000000-0000-4000-8000-000000000000';
const databaseId = local ? developmentDatabaseId : values['database-id'];
if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(databaseId ?? '') ||
    (!local && databaseId === developmentDatabaseId)) {
  throw new Error('Provide the new Cloudflare D1 database ID, or use --local for the emulator.');
}
if (local && values['custom-domain']) {
  throw new Error('Use --custom-domain only after the remote preview has been verified.');
}

const buildConfig = new URL('../dist/server/wrangler.json', import.meta.url);
const config = JSON.parse(await readFile(buildConfig, 'utf8'));
const outputName = local ? 'wrangler.maseera.local.json' : 'wrangler.maseera.json';
const outputConfig = new URL(outputName, buildConfig);
config.name = local ? 'maseera-local' : 'maseera';
config.workers_dev = !local && !values['custom-domain'];
config.preview_urls = false;
config.assets = { ...config.assets, binding: 'ASSETS' };
config.d1_databases = [{
  binding: 'DB',
  database_name: local ? 'maseera-local' : 'maseera',
  database_id: databaseId,
  migrations_dir: '../../drizzle',
}];
config.r2_buckets = values['r2-bucket']
  ? [{ binding: 'BUCKET', bucket_name: values['r2-bucket'] }]
  : local ? [{ binding: 'BUCKET', bucket_name: 'maseera-local' }] : [];
config.vars = { AI_TRIAL_ENABLED: 'false', TRUST_CHATGPT_AUTH_HEADERS: 'false' };
if (values['custom-domain']) {
  config.routes = [{ pattern: 'maseera.daneshyarhub.ir', custom_domain: true }];
}

// Teacher editions contain source answer material. Keep them out of both
// the public catalog and the public asset manifest on this deployment.
const assets = new URL(config.assets.directory + '/', buildConfig);
const catalog = new URL('study-books/catalog.mjs', assets);
const ignoreFile = new URL('.assetsignore', assets);
const publicBooks = STUDY_BOOKS.filter(book => !book.teacher);
const ignore = await readFile(ignoreFile, 'utf8');
const ignoreRules = [
  ...ignore.trim().split(/\r?\n/).filter(Boolean),
  'wrangler.maseera*.json',
  'study-books/*-teacher/',
];
await writeFile(catalog, 'export const STUDY_BOOKS = ' + JSON.stringify(publicBooks, null, 2) + ';\n');
await writeFile(ignoreFile, [...new Set(ignoreRules)].join('\n') + '\n');
await writeFile(outputConfig, JSON.stringify(config, null, 2) + '\n');
console.log('Cloudflare configuration: ' + basename(fileURLToPath(outputConfig)));
