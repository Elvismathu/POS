'use strict';
const app=require('express')(),db=require('./db'),images=require('./images'),{wrap,fail,safeText,number,locked}=require('./common');
app.use(require('body-parser').json());
app.get('/get',wrap(async(req,res)=>{const s=await db.settings.findOneAsync({_id:1});res.json(s?{...s,localTill:Number(require('../sync/context').get().data.till)||1}:null)}));
app.post('/till',wrap(async(req,res)=>locked(async()=>{const ctx=require('../sync/context').get();ctx.data.till=number(req.body.till,'till',{min:1,max:9999,integer:true});ctx.save();res.json({till:ctx.data.till})})));
app.post('/post',images.parse,wrap(async(req,res)=>locked(async()=>{
 const b=req.body,old=await db.settings.findOneAsync({_id:1});
 const settings={app:'Standalone Point of Sale',store:safeText(b.store,'store name',150,true),address_one:safeText(b.address_one,'address',250),address_two:safeText(b.address_two,'address',250),contact:safeText(b.contact,'contact',80),tax:safeText(b.tax,'tax number',80),symbol:safeText(b.symbol,'currency',12,true),percentage:String(number(b.percentage,'tax percentage',{max:100})),charge_tax:b.charge_tax==='on',footer:safeText(b.footer,'receipt footer',500)};
 const till=b.till==null||b.till===''?null:number(b.till,'till',{min:1,max:9999,integer:true});
 settings.img=images.save(req.file,old?.settings?.img,b.remove==='1');
 try{await db.settings.updateAsync({_id:1},{$set:{settings}},{upsert:true})}catch(e){if(req.file)images.discard(settings.img);throw e}
 if(till!==null){const ctx=require('../sync/context').get();ctx.data.till=till;ctx.save()}
 res.sendStatus(200);
})));
module.exports=app;
