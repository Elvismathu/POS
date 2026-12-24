'use strict';
const crypto=require('crypto'),bcrypt=require('bcryptjs'),db=require('./db');
const permissions=['perm_products','perm_categories','perm_transactions','perm_users','perm_settings'];
const sessions=new Map(),TTL=12*60*60*1000;
const admin=u=>Number(u?._id)===1;
const can=(u,p)=>admin(u)||Number(u?.[p])===1;
const publicUser=u=>{if(!u)return null;const out={_id:u._id,username:u.username,fullname:u.fullname,status:u.status||''};for(const p of permissions)out[p]=admin(u)?1:Number(u[p])===1?1:0;return out};
const tokenKey=t=>crypto.createHash('sha256').update(t).digest('hex');
function issue(user,mustChange=false){
 for(const [k,v] of sessions)if(v.expires<=Date.now())sessions.delete(k);
 const token=crypto.randomBytes(32).toString('base64url');sessions.set(tokenKey(token),{id:user._id,hash:user.password,expires:Date.now()+TTL,mustChange});return token;
}
async function authenticate(token){
 if(typeof token!=='string'||! /^[\w-]{43}$/.test(token))return null;
 const key=tokenKey(token),s=sessions.get(key);if(!s||s.expires<=Date.now()){sessions.delete(key);return null}
 const user=await db.users.findOneAsync({_id:s.id});
 if(!user||user.password!==s.hash){sessions.delete(key);return null}
 return {user,session:s,key};
}
function revokeId(id){for(const [k,s] of sessions)if(String(s.id)===String(id))sessions.delete(k)}
function clear(){sessions.clear()}
async function login(username,password){
 if(typeof username!=='string'||typeof password!=='string'||username.length>100||password.length>200)return null;
 const user=await db.users.findOneAsync({username:username.trim()});
 // Support legacy escaped usernames.
 const u=user||await db.users.findOneAsync({username:require('validator').escape(username.trim())});
 if(!u||!await bcrypt.compare(password,u.password))return null;
 const mustChange=admin(u)&&(u.mustChangePassword===true||await bcrypt.compare('admin',u.password));
 return {...publicUser(u),auth:true,token:issue(u,mustChange),mustChangePassword:mustChange};
}
function requireAuth(req,res,next){
 const header=req.get('authorization')||'';
 authenticate(header.startsWith('Bearer ')?header.slice(7):'').then(a=>{
   if(!a)return res.status(401).json({error:'Sign in required.'});
   req.user=a.user;req.session=a.session;req.sessionKey=a.key;
   if(a.session.mustChange && !['/api/users/password','/api/users/logout','/api/users/me'].includes(req.originalUrl.split('?')[0]))return res.status(403).json({error:'Change the default administrator password first.',code:'PASSWORD_CHANGE_REQUIRED'});
   next();
 }).catch(e=>{console.error('[Auth]',e);res.status(500).json({error:'Authentication unavailable.'})});
}
function role(permission){return (req,res,next)=>can(req.user,permission)?next():res.status(403).json({error:'You do not have permission for this action.'})}
function requireAdmin(req,res,next){return admin(req.user)?next():res.status(403).json({error:'Administrator permission required.'})}
function logout(key){sessions.delete(key)}
module.exports={permissions,admin,can,publicUser,issue,authenticate,login,requireAuth,role,requireAdmin,revokeId,clear,logout};
