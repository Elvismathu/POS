'use strict';
const fs=require('fs'),fsp=fs.promises,path=require('path'),crypto=require('crypto'),yazl=require('yazl'),unzipper=require('unzipper'),{pipeline}=require('stream/promises');
const knownDb=['inventory.db','transactions.db','customers.db','categories.db','settings.db','users.db','stockmoves.db','tombstones.db','checkout-journal.db'];
const rootDir=()=>path.join(process.env.APPDATA,process.env.APPNAME);
const dbDir=()=>path.join(rootDir(),'server','databases'),uploadsDir=()=>path.join(rootDir(),'uploads');
async function zip(dest,fill){
 await fsp.mkdir(path.dirname(dest),{recursive:true});
 const archive=new yazl.ZipFile(),output=fs.createWriteStream(dest,{flags:'wx'});
 const complete=pipeline(archive.outputStream,output);
 fill({file:(file,o)=>archive.addFile(file,o.name),append:(value,o)=>archive.addBuffer(Buffer.from(value),o.name)});
 archive.end();await complete;
}
async function hashFile(file){const hash=crypto.createHash('sha256');for await(const chunk of fs.createReadStream(file))hash.update(chunk);return hash.digest('hex')}
async function createBackup(dest,{databases=dbDir(),uploads=uploadsDir()}={}){
 const tmp=await fsp.mkdtemp(path.join(path.dirname(dest),'.pos-backup-'));
 try{
  const inner=path.join(tmp,'backup.zip'),outer=path.join(tmp,'outer.zip');
  await zip(inner,a=>{
   for(const n of knownDb){const f=path.join(databases,n);if(fs.existsSync(f))a.file(f,{name:'databases/'+n})}
   if(fs.existsSync(uploads))for(const entry of fs.readdirSync(uploads,{withFileTypes:true}))if(entry.isFile()&&/^[\w.-]{1,160}$/.test(entry.name)&&!entry.name.startsWith('.'))a.file(path.join(uploads,entry.name),{name:'uploads/'+entry.name});
  });
  const digest=await hashFile(inner);
  await zip(outer,a=>{a.file(inner,{name:'backup.zip'});a.append(digest,{name:'sha256.txt'})});
  // Atomic replacement of a previous backup on the same volume; preserve old one if rename fails.
  await fsp.rename(outer,dest);
  return {path:dest,sha256:digest};
 }finally{await fsp.rm(tmp,{recursive:true,force:true})}
}
async function stageRestore(archivePath,root=rootDir()){
 await fsp.mkdir(root,{recursive:true});
 const stage=await fsp.mkdtemp(path.join(root,'.restore-stage-'));
 try{
  const z=await unzipper.Open.file(archivePath),sha=z.files.find(e=>e.path==='sha256.txt'),inner=z.files.find(e=>e.path==='backup.zip');
  if(!sha||!inner||sha.uncompressedSize>128||inner.uncompressedSize>1e9)throw Error('Invalid POS backup archive.');
  const expected=(await sha.buffer()).toString().trim();if(!/^[a-f0-9]{64}$/.test(expected))throw Error('Backup integrity check failed.');
  const file=path.join(stage,'payload.zip');await pipeline(inner.stream(),fs.createWriteStream(file,{flags:'wx'}));
  if(await hashFile(file)!==expected)throw Error('Backup integrity check failed.');
  const files=(await unzipper.Open.file(file)).files,seen=new Set();let size=0;
  for(const dir of ['databases','uploads'])await fsp.mkdir(path.join(stage,dir),{recursive:true});
  for(const entry of files){
   if(entry.type==='Directory')continue;
   const match=/^(databases|uploads)\/([\w.-]{1,160})$/.exec(entry.path);
   if(!match||match[2].startsWith('.')||seen.has(entry.path))throw Error('Invalid or duplicate backup entry.');
   const [,folder,name]=match;
   if(folder==='databases'&&!knownDb.includes(name))throw Error('Unknown database file in archive.');
   size+=entry.uncompressedSize;if(size>1e9)throw Error('Backup exceeds restore size limit.');
   seen.add(entry.path);await pipeline(entry.stream(),fs.createWriteStream(path.join(stage,folder,name),{flags:'wx'}));
  }
  for(const n of knownDb.slice(0,6))if(!seen.has('databases/'+n))throw Error('Incomplete backup: '+n);
  // Load every database in isolation to detect invalid NeDB content before schedule.
  const Datastore=require('@seald-io/nedb');
  for(const n of knownDb)if(seen.has('databases/'+n)){
   const d=new Datastore({filename:path.join(stage,'databases',n),corruptAlertThreshold:0});
   await d.loadDatabaseAsync();await d.findAsync({});
  }
  await fsp.rm(file);return stage;
 }catch(e){await fsp.rm(stage,{recursive:true,force:true});throw e}
}
function marker(root){return path.join(root,'.pending-restore.json')}
function scheduleRestore(stage,root=rootDir()){
 const base=path.basename(stage);if(!/^\.restore-stage-[\w-]+$/.test(base)||path.dirname(stage)!==root)throw Error('Invalid restore staging directory');
 const data={stage:base,old:'.restore-previous-'+crypto.randomUUID()};
 fs.writeFileSync(marker(root)+'.tmp',JSON.stringify(data),{flag:'w'});fs.renameSync(marker(root)+'.tmp',marker(root));
}
// Called BEFORE NeDB loads any files. Each rename is recoverable on next launch;
// the original data is retained in the recovery directory, not mixed into restored data.
function applyPending(root){
 const m=marker(root);if(!fs.existsSync(m))return null;
 const d=JSON.parse(fs.readFileSync(m,'utf8'));
 if(!/^\.restore-stage-[\w-]+$/.test(d.stage)||!/^\.restore-previous-[\w-]+$/.test(d.old))throw Error('Invalid pending restore marker');
 const stage=path.join(root,d.stage),old=path.join(root,d.old);fs.mkdirSync(old,{recursive:true});
 const pairs=[['databases',path.join(root,'server','databases')],['uploads',path.join(root,'uploads')]];
 for(const [name,dest] of pairs){
   const src=path.join(stage,name),prev=path.join(old,name);
   fs.mkdirSync(path.dirname(dest),{recursive:true});
   if(fs.existsSync(src)){if(fs.existsSync(dest)&&!fs.existsSync(prev))fs.renameSync(dest,prev);if(fs.existsSync(dest))throw Error('Restore destination conflict. Previous data retained.');fs.renameSync(src,dest)}
   else if(!fs.existsSync(dest))throw Error('Restore staging incomplete. Previous data retained.');
 }
 fs.unlinkSync(m);fs.rmSync(stage,{recursive:true,force:true});return old;
}
module.exports={knownDb,rootDir,dbDir,uploadsDir,createBackup,stageRestore,scheduleRestore,applyPending};
