'use strict';
const app=require('express')(),bcrypt=require('bcryptjs'),db=require('./db'),auth=require('./auth');
const {wrap,fail,text,byId,freshId,locked}=require('./common');
app.use(require('body-parser').json());
let initializing;
async function initialize(){
 if(!initializing)initializing=locked(async()=>{
   if(await db.users.countAsync({})===0)await db.users.insertAsync({_id:1,username:'admin',fullname:'Administrator',password:await bcrypt.hash('admin',10),mustChangePassword:true,status:'',...Object.fromEntries(auth.permissions.map(p=>[p,1]))});
 }).finally(()=>{initializing=null});
 await initializing;
}
app.get('/check',wrap(async(req,res)=>{await initialize();res.sendStatus(200)}));
app.post('/login',wrap(async(req,res)=>{
 const result=await auth.login(req.body.username,req.body.password);
 if(!result)return res.json({auth:false});
 await db.users.updateAsync({_id:result._id},{$set:{status:'Logged In_'+new Date().toISOString()}},{});
 res.json(result);
}));
app.get('/me',wrap(async(req,res)=>res.json({...auth.publicUser(req.user),mustChangePassword:req.session.mustChange})));
app.post('/logout',wrap(async(req,res)=>{
 auth.logout(req.sessionKey);
 await db.users.updateAsync({_id:req.user._id},{$set:{status:'Logged Out_'+new Date().toISOString()}},{});
 res.sendStatus(200);
}));
app.post('/password',wrap(async(req,res)=>{
 const p=req.body.password,c=req.body.confirm,current=req.body.current;
 if(typeof current!=='string'||!await bcrypt.compare(current,req.user.password))fail(403,'Current password is incorrect.');
 if(typeof p!=='string'||p.length<8||p.length>72||Buffer.byteLength(p)>72||p===current||p!==c||p==='admin')fail(400,'Choose a different password of 8–72 bytes and confirm it.');
 const hash=await bcrypt.hash(p,10);
 await locked(()=>db.users.updateAsync({_id:req.user._id},{$set:{password:hash,mustChangePassword:false}},{}));
 auth.revokeId(req.user._id);
 res.json({auth:true,token:auth.issue({...req.user,password:hash}),...auth.publicUser(req.user)});
}));
app.get('/all',wrap(async(req,res)=>{
 if(!auth.can(req.user,'perm_users'))fail(403,'User administration permission required.');
 res.json((await db.users.findAsync({})).map(auth.publicUser));
}));
app.get('/directory',wrap(async(req,res)=>{
 const users=auth.can(req.user,'perm_transactions')||auth.can(req.user,'perm_users')?await db.users.findAsync({}):[req.user];
 res.json(users.map(u=>({_id:u._id,fullname:u.fullname})));
}));
app.get('/user/:userId',wrap(async(req,res)=>{
 if(String(req.user._id)!==req.params.userId&&!auth.can(req.user,'perm_users'))fail(403,'Permission denied.');
 const u=await byId(db.users,req.params.userId);if(!u)fail(404,'User not found.');
 res.json(auth.publicUser(u));
}));
app.delete('/user/:userId',wrap(async(req,res)=>locked(async()=>{
 if(!auth.can(req.user,'perm_users'))fail(403,'Permission denied.');
 const u=await byId(db.users,req.params.userId);if(!u)fail(404,'User not found.');
 if(auth.admin(u)||String(req.user._id)===String(u._id))fail(409,'Cannot delete the administrator or your own account.');
 await db.users.removeAsync({_id:u._id},{});auth.revokeId(u._id);res.sendStatus(200);
})));
app.post('/post',wrap(async(req,res)=>locked(async()=>{
 const b=req.body,create=b.id===''||b.id==null,old=create?null:await byId(db.users,b.id);
 if(!create&&!old)fail(404,'User not found.');
 const self=old&&String(old._id)===String(req.user._id),manager=auth.can(req.user,'perm_users');
 if(!manager&&!self)fail(403,'Permission denied.');
 if(old&&auth.admin(old)&&!self)fail(403,'Only the administrator can edit their own account.');
 const username=text(b.username,'username',100,true),fullname=text(b.fullname,'full name',150,true);
 if(!/^[\w.@-]+$/.test(username))fail(400,'Username may contain letters, numbers, dots, @, underscores or hyphens.');
 const dup=await db.users.findOneAsync({username});if(dup&&(!old||dup._id!==old._id))fail(409,'Username already exists.');
 const p=b.password||'';
 if((create||p)&&(typeof p!=='string'||p.length<8||Buffer.byteLength(p)>72||p!==b.pass||p==='admin'))fail(400,'Enter matching passwords of 8–72 bytes.');
 if(self&&(p||username!==old.username)&&(!b.current||!await bcrypt.compare(b.current,old.password)))fail(403,'Current password required.');
 const patch={username,fullname};
 if(p){patch.password=await bcrypt.hash(p,10);patch.mustChangePassword=false}
 if(manager&&!self)for(const perm of auth.permissions)patch[perm]=b[perm]==='on'||b[perm]===true||b[perm]===1?1:0;
 if(create){const u=await db.users.insertAsync({_id:await freshId(db.users),status:'',...patch});return res.json(auth.publicUser(u))}
 await db.users.updateAsync({_id:old._id},{$set:patch},{});if(p)auth.revokeId(old._id);res.sendStatus(200);
})));
module.exports=app;
module.exports.initialize=initialize;
