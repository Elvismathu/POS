'use strict';
const http=require('http'),express=require('express')(),server=http.createServer(express);
const bodyParser=require('body-parser'),rateLimit=require('express-rate-limit'),pkg=require('./package.json'),{app}=require('electron');
process.env.APPDATA=app.getPath('appData');process.env.APPNAME=pkg.name;
const auth=require('./api/auth');
const port=Number(process.env.PORT||0);
let maintenance=false;
express.use(bodyParser.json({limit:'1mb'}));
express.use(bodyParser.urlencoded({extended:false,limit:'1mb'}));
express.use((req,res,next)=>{
 const origin=req.get('origin');
 // Packaged file:// renderer has opaque origin; remote web origins may not access POS.
 if(origin&&origin!=='null'&&!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin))return res.status(403).json({error:'Origin denied.'});
 if(origin==='null')res.set('Access-Control-Allow-Origin','null');
 else if(origin)res.set('Access-Control-Allow-Origin',origin);
 res.set('Vary','Origin');res.set('Access-Control-Allow-Headers','Content-Type,Authorization');res.set('Access-Control-Allow-Methods','GET,POST,PUT,DELETE,OPTIONS');
 if(req.method==='OPTIONS')return res.sendStatus(204);
 if(maintenance)return res.status(503).json({error:'POS is performing maintenance. Please wait.'});
 next();
});
express.get('/',(req,res)=>res.send('POS Server Online.'));
const limiter=rateLimit({windowMs:15*60*1000,max:20,standardHeaders:true,legacyHeaders:false});
const users=require('./api/users');
express.use('/api/users/login',limiter);
express.use((req,res,next)=>{
 if((req.path.replace(/\/$/,'')==='/api/users/check'&&req.method==='GET')||(req.path==='/api/users/login'&&req.method==='POST'))return next();
 return auth.requireAuth(req,res,next);
});
express.use('/api/users',users);
express.use((req,res,next)=>require('./api/transactions').recover().then(()=>next()).catch(e=>{console.error('[Recovery]',e);res.status(503).json({error:'A checkout is awaiting recovery. Retry when storage is available.'})}));
express.use('/api/inventory',(req,res,next)=>req.method==='GET'||req.path==='/product/sku'?next():auth.role('perm_products')(req,res,next),require('./api/inventory'));
express.use('/api/customers',(req,res,next)=>['PUT','DELETE'].includes(req.method)?auth.role('perm_settings')(req,res,next):next(),require('./api/customers'));
express.use('/api/categories',(req,res,next)=>req.method==='GET'?next():auth.role('perm_categories')(req,res,next),require('./api/categories'));
express.use('/api/settings',(req,res,next)=>req.method==='GET'?next():auth.role('perm_settings')(req,res,next),require('./api/settings'));
express.use('/api/sync',auth.role('perm_settings'),require('./sync/routes'));
express.use('/analytics',auth.role('perm_transactions'),require('./api/analytics'));
express.use('/system',auth.requireAdmin,require('./api/system'));
express.use('/api',(req,res,next)=>['/all','/by-date','/refund'].includes(req.path)?auth.role('perm_transactions')(req,res,next):next(),require('./api/transactions'));
express.use((err,req,res,next)=>{console.error(err);if(!res.headersSent)res.status(err.status||500).json({error:err.status===400?'Invalid request.':'Request failed.'})});
const ready=(async()=>{
 try{await require('./sync/service').start();await require('./api/transactions').recover()}catch(e){console.error('POS recovery required',e)}
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',()=>{process.env.PORT=String(server.address().port);console.log('Listening on PORT',process.env.PORT);resolve()})});
})();
async function enterMaintenance(){maintenance=true;await require('./sync/service').stop()}
function leaveMaintenance(){maintenance=false;require('./sync/service').start().catch(console.error)}
module.exports={ready,enterMaintenance,leaveMaintenance,close:()=>new Promise(resolve=>server.close(resolve))};
