'use strict';
const app=require('express')(),db=require('./db'),images=require('./images'),{wrap,fail,safeText,text,number,money,expiry,byId,freshId,locked}=require('./common');
app.use(require('body-parser').json());
const barcode=v=>{const s=text(String(v??''),'barcode',64,true);if(!/^\d{1,64}$/.test(s))fail(400,'Barcode must contain digits only.');return s};
function matchesBarcode(p,code){return String(p.barcode)===code||(typeof p.barcode==='number'&&String(p.barcode)===code.replace(/^0+(?=\d)/,''))}
app.get('/products',wrap(async(req,res)=>res.json(await db.inventory.findAsync({}))));
app.get('/product/:productId',wrap(async(req,res)=>{const p=await byId(db.inventory,req.params.productId);if(!p)fail(404,'Product not found.');res.json(p)}));
app.post('/product/sku',wrap(async(req,res)=>{
 const code=barcode(req.body.skuCode),matches=(await db.inventory.findAsync({})).filter(p=>matchesBarcode(p,code));
 if(matches.length>1)fail(409,'Ambiguous barcode. Resolve duplicate inventory records before scanning.');
 if(!matches.length)fail(404,'Barcode not found.');res.json(matches[0]);
}));
app.post('/product',images.parse,wrap(async(req,res)=>locked(async()=>{
 const b=req.body,creating=b.id===''||b.id==null,old=creating?null:await byId(db.inventory,b.id);
 if(!creating&&!old)fail(404,'Product not found.');
 const code=barcode(b.barcode);
 if((await db.inventory.findAsync({})).some(p=>(!old||p._id!==old._id)&&matchesBarcode(p,code)))fail(409,'Barcode already assigned to a product.');
 const category=String(b.category||'0');if(category!=='0'&&!await byId(db.categories,category))fail(400,'Category not found.');
 const expirationDate=expiry(b.expirationDate).format('DD-MMM-YYYY');
 const product={_id:old?old._id:await freshId(db.inventory),barcode:code,category,expirationDate,
  name:safeText(b.name,'product name',250,true),price:(money(b.price,'price')/100).toFixed(2),
  cost:b.cost===''||b.cost==null?null:money(b.cost,'purchase cost')/100,
  quantity:number(b.quantity,'quantity',{integer:true,empty:true,max:1e9}),
  minStock:number(b.minStock,'minimum stock',{integer:true,empty:true,max:1e9}),
  stock:b.stock==='on'?0:1};
 // Avoid overwriting stock altered since the edit screen was opened.
 if(old&&b.originalQuantity!==undefined&&b.originalQuantity!==''&&Number(old.quantity)!==Number(b.originalQuantity))fail(409,'Stock changed since you opened this product. Reopen it and retry.');
 product.img=images.save(req.file,old?.img,b.remove==='1');
 try{if(old)await db.inventory.updateAsync({_id:old._id},{$set:Object.fromEntries(Object.entries(product).filter(([k])=>k!=='_id'))},{});else await db.inventory.insertAsync(product)}
 catch(e){if(req.file)images.discard(product.img);throw e}
 res.sendStatus(200);
})));
app.delete('/product/:productId',wrap(async(req,res)=>locked(async()=>{const p=await byId(db.inventory,req.params.productId);if(!p)fail(404,'Product not found.');await db.inventory.removeAsync({_id:p._id},{});res.sendStatus(200)})));
// Stock movements have stable IDs. Replaying a pending checkout cannot decrement twice.
app.decrementInventory=async function(items,token){
 const quantities=new Map();
 for(const item of items)if(item.tracked!==false){const key=String(item.id);quantities.set(key,(quantities.get(key)||0)+Number(item.quantity))}
 for(const [id,quantity] of quantities)await require('../sync/replica').checkoutMovement(id,-quantity,token);
};
module.exports=app;
