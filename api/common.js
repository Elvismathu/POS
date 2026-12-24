'use strict';
const crypto=require('crypto'),validator=require('validator'),moment=require('moment');
const db=require('./db');
class ApiError extends Error{constructor(status,message){super(message);this.status=status}}
const fail=(status,message)=>{throw new ApiError(status,message)};
const wrap=fn=>(req,res,next)=>Promise.resolve().then(()=>fn(req,res,next)).catch(e=>{if(res.headersSent)return; if(!e.status)console.error(e);res.status(e.status||500).json({error:e.status?e.message:'Operation failed. Please retry.',message:e.status?e.message:'Operation failed. Please retry.'})});
const text=(v,field,max=200,required=false)=>{if(v==null)v='';if(typeof v!=='string')fail(400,'Invalid '+field);v=v.trim();if((required&&!v)||v.length>max||/[\u0000-\u001f\u007f]/.test(v))fail(400,'Invalid '+field);return v};
const safeText=(v,f,max,required)=>validator.escape(text(v,f,max,required));
const number=(v,field,{min=0,max=1e12,integer=false,empty=false}={})=>{if(empty&&(v===''||v==null))return 0;if(typeof v!=='number'&&typeof v!=='string'||String(v).trim()===''||!/^\d+(?:\.\d+)?$/.test(String(v)))fail(400,'Invalid '+field);const n=Number(v);if(!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isSafeInteger(n)))fail(400,'Invalid '+field);return n};
const money=(v,field,empty=false)=>{const n=number(v,field,{max:1e10,empty});if(Math.abs(n*100-Math.round(n*100))>1e-5)fail(400,field+' must have at most two decimal places');return Math.round(n*100)};
const ids=v=>/^\d+$/.test(String(v))&&Number.isSafeInteger(Number(v))?[String(v),Number(v)]:[String(v)];
const byId=(store,id)=>store.findOneAsync({_id:{$in:ids(id)}});
const id=()=>Date.now()*1000+crypto.randomInt(1000);
async function freshId(store){for(let i=0;i<50;i++){const n=id();if(!await byId(store,n))return n;}return fail(503,'Unable to allocate an ID. Retry.')}
const expiry=(v,required=true)=>{if(!v&&!required)return null;const d=moment.isMoment(v)?v:moment(v,['DD-MMM-YYYY','YYYY-MM-DD'],true);if(!d.isValid())fail(400,'Invalid expiration date');return d};
function expired(v){try{return expiry(v).isSameOrBefore(moment(),'day')}catch{return true}}
let queue=Promise.resolve();
const locked=fn=>{const p=queue.then(fn);queue=p.catch(()=>{});return p};
module.exports={ApiError,fail,wrap,text,safeText,number,money,ids,byId,freshId,expiry,expired,locked};
