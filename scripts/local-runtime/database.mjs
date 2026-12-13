import {DatabaseSync} from 'node:sqlite';
import {mkdirSync,readdirSync,readFileSync} from 'node:fs';
import {dirname,join} from 'node:path';
import {createHash} from 'node:crypto';
export function openLocalDatabase(filename,migrationsDirectory){
 mkdirSync(dirname(filename),{recursive:true,mode:0o700});
 const sql=new DatabaseSync(filename);
 sql.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
 sql.exec('CREATE TABLE IF NOT EXISTS _masira_migrations (name TEXT PRIMARY KEY,sha256 TEXT NOT NULL,applied_at TEXT NOT NULL)');
 const files=readdirSync(migrationsDirectory).filter(file=>/^\d{4}_.+\.sql$/.test(file)).sort();
 if(!files.length){sql.close();throw new Error('No database migrations were found');}
 try{
  for(const name of files){
   const source=readFileSync(join(migrationsDirectory,name),'utf8'),sha256=createHash('sha256').update(source).digest('hex');
   const previous=sql.prepare('SELECT sha256 FROM _masira_migrations WHERE name=?').get(name);
   if(previous){if(previous.sha256!==sha256)throw new Error('Applied migration was modified: '+name);continue;}
   sql.exec('BEGIN IMMEDIATE');
   try{sql.exec(source);sql.prepare('INSERT INTO _masira_migrations VALUES (?,?,?)').run(name,sha256,new Date().toISOString());sql.exec('COMMIT');}
   catch(error){sql.exec('ROLLBACK');throw error;}
  }
 }catch(error){sql.close();throw error;}
 const prepare=query=>{
  const statement={query,parameters:[],bind(...parameters){return {...this,parameters};},_execute(kind){
   const compiled=sql.prepare(this.query),parameters=this.parameters.map(value=>value instanceof Uint8Array?value:value===undefined?null:value);
   if(kind==='first'){return compiled.get(...parameters)||null;}
   if(kind==='all'){return {success:true,results:compiled.all(...parameters),meta:{}};}
   const result=compiled.run(...parameters);return {success:true,results:[],meta:{changes:Number(result.changes),last_row_id:Number(result.lastInsertRowid)}};
  },async first(column){const row=this._execute('first');return column?(row?.[column]??null):row;},async all(){return this._execute('all');},async run(){return this._execute('run');}};
  return statement;
 };
 return {prepare,async batch(statements){
  sql.exec('BEGIN IMMEDIATE');try{const results=statements.map(statement=>statement._execute('all'));sql.exec('COMMIT');return results;}catch(error){sql.exec('ROLLBACK');throw error;}
 },async exec(query){sql.exec(query);return {count:1,duration:0};},close(){sql.close();},migrationCount:files.length};
}
