'use strict';
const app=require('express')(),db=require('./db'),auth=require('./auth'),bcrypt=require('bcryptjs'),fs=require('fs'),path=require('path'),backup=require('../shared/backup');
const {wrap,fail,locked}=require('./common');
app.use(require('body-parser').json());
app.post('/reset',wrap(async(req,res)=>locked(async()=>{
 if(req.body.confirmation!=='RESET_SYSTEM_CONFIRMED')fail(400,'Reset confirmation required.');
 const admin=await db.users.findOneAsync({_id:1});
 if(!auth.admin(req.user)||!admin||typeof req.body.password!=='string'||!await bcrypt.compare(req.body.password,admin.password))fail(403,'Administrator password is required to reset.');
 const state=require('../sync/context').get().data;if(state.enabled||state.peers.length)fail(409,'Disable POS Link and unlink all computers first.');
 // Preserve a recovery copy before deliberate destructive reset.
 const folder=path.join(backup.rootDir(),'backups');fs.mkdirSync(folder,{recursive:true});
 await backup.createBackup(path.join(folder,'pre-reset-'+Date.now()+'.zip'));
 await new Promise((resolve,reject)=>db._reset(e=>e?reject(e):resolve()));
 fs.rmSync(backup.uploadsDir(),{recursive:true,force:true});fs.mkdirSync(backup.uploadsDir(),{recursive:true});
 auth.clear();res.json({success:true,message:'Reset completed. A pre-reset backup has been retained.'});
})));
app.get('/info',wrap(async(req,res)=>{
 const info={},dir=backup.dbDir();let total=0;
 for(const n of backup.knownDb){const file=path.join(dir,n);if(fs.existsSync(file)){const s=fs.statSync(file);info[n]={exists:true,size:s.size,sizeInKB:(s.size/1024).toFixed(2),modified:s.mtime};total+=s.size}else info[n]={exists:false}}
 res.json({databases:info,totalSize:total,totalSizeInKB:(total/1024).toFixed(2),totalSizeInMB:(total/1048576).toFixed(2)});
}));
app.post('/backup',wrap(async(req,res)=>locked(async()=>{
 const dest=path.join(backup.rootDir(),'backups','POS-backup-'+Date.now()+'.zip');
 await fs.promises.mkdir(path.dirname(dest),{recursive:true});
 await backup.createBackup(dest);res.json({success:true,backupLocation:dest,filesBackedUp:backup.knownDb,includesUploads:true});
})));
module.exports=app;
