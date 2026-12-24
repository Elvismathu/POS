'use strict';
const app=require('express')(),db=require('./db'),{wrap,fail,text,byId,freshId,locked}=require('./common');
app.use(require('body-parser').json());
function fields(b){return{name:text(b.name,'customer name',150,true),phone:text(b.phone,'phone',50),email:text(b.email,'email',200),address:text(b.address,'address',500)}}
app.get('/all',wrap(async(req,res)=>res.json(await db.customers.findAsync({}))));
app.get('/customer/:customerId',wrap(async(req,res)=>{const c=await byId(db.customers,req.params.customerId);if(!c)fail(404,'Customer not found.');res.json(c)}));
app.post('/customer',wrap(async(req,res)=>locked(async()=>{const c=await db.customers.insertAsync({_id:await freshId(db.customers),...fields(req.body)});res.status(200).json(c)})));
app.put('/customer',wrap(async(req,res)=>locked(async()=>{const c=await byId(db.customers,req.body._id);if(!c)fail(404,'Customer not found.');await db.customers.updateAsync({_id:c._id},{$set:fields(req.body)},{});res.sendStatus(200)})));
app.delete('/customer/:customerId',wrap(async(req,res)=>locked(async()=>{const c=await byId(db.customers,req.params.customerId);if(!c)fail(404,'Customer not found.');if((await db.transactions.findAsync({status:0})).some(t=>String(t.customer?.id)===String(c._id)))fail(409,'Complete or cancel held orders before deleting this customer.');await db.customers.removeAsync({_id:c._id},{});res.sendStatus(200)})));
module.exports=app;
