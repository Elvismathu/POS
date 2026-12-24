'use strict';
const app=require('express')(),db=require('./db'),{wrap,fail,text,byId,freshId,locked}=require('./common');
app.use(require('body-parser').json());
function fields(b){return {name:text(b.name,'category name',120,true),icon:/^[a-z0-9-]{1,40}$/.test(b.icon||'')?b.icon:'cross',color:/^[a-z0-9-]{1,20}$/.test(b.color||'')?b.color:'cobalt'}}
app.get('/all',wrap(async(req,res)=>res.json(await db.categories.findAsync({}))));
app.post('/category',wrap(async(req,res)=>locked(async()=>{const values=fields(req.body);await db.categories.insertAsync({_id:await freshId(db.categories),...values});res.sendStatus(200)})));
app.put('/category',wrap(async(req,res)=>locked(async()=>{const c=await byId(db.categories,req.body.id);if(!c)fail(404,'Category not found.');await db.categories.updateAsync({_id:c._id},{$set:fields(req.body)},{});res.sendStatus(200)})));
app.delete('/category/:categoryId',wrap(async(req,res)=>locked(async()=>{const c=await byId(db.categories,req.params.categoryId);if(!c)fail(404,'Category not found.');if((await db.inventory.findAsync({})).some(p=>String(p.category)===String(c._id)))fail(409,'Reassign products before deleting this category.');await db.categories.removeAsync({_id:c._id},{});res.sendStatus(200)})));
module.exports=app;
