const {JSDOM,VirtualConsole}=require('jsdom');
const fs=require('fs'),path=require('path'),assert=require('assert'),Module=require('module'),os=require('os');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'pos-dom-')),cwd=process.cwd();
const req=Module.createRequire(path.join(cwd,'package.json')),orig=Module._load;
Module._load=function(id,...a){if(id==='electron')return {app:{getPath:()=>root}};return orig.call(this,id,...a)};process.env.PORT='0';
const server=req('./server');
(async()=>{
 await server.ready;Module._load=orig;let auth={},user={},store={},errors=[],url='http://127.0.0.1:'+process.env.PORT;
 const r=async(m,p,b,token=auth.token)=>{const v=await fetch(url+p,{method:m,headers:{...(b instanceof FormData?{}:b?{'content-type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},body:b instanceof FormData?b:b?JSON.stringify(b):undefined});let x=await v.text();try{x=JSON.parse(x)}catch{}return{status:v.status,data:x}};
 await r('GET','/api/users/check');let l=(await r('POST','/api/users/login',{username:'admin',password:'admin'})).data;
 l=(await r('POST','/api/users/password',{current:'admin',password:'TestPassword123',confirm:'TestPassword123'},l.token)).data;auth={token:l.token};user=l;
 const form=obj=>{const f=new FormData();for(const[k,v]of Object.entries(obj))f.append(k,v);return f};
 await r('POST','/api/settings/post',form({store:'Synthetic Store',symbol:'KES',percentage:'0',img:'',remove:'',address_one:'',address_two:'',tax:'',contact:'',footer:''}));
 await r('POST','/api/inventory/product',form({id:'',name:'Synthetic Med',barcode:'00123',category:'0',price:'100',cost:'50',quantity:'30',expirationDate:'31-Dec-2035',minStock:'2',img:'',remove:''}));
 const v=new VirtualConsole();v.on('jsdomError',e=>{if(!e.message.includes('Not implemented: HTMLCanvasElement'))errors.push(e.message)});v.on('error',(...x)=>errors.push(x.join(' ')));
 async function open(){const d=new JSDOM(fs.readFileSync('index.html','utf8'),{runScripts:'outside-only',url:'file://'+path.join(cwd,'index.html'),pretendToBeVisual:true,virtualConsole:v});const w=d.window;
 w.POSBridge={environment:()=>({port:process.env.PORT,appName:'POS'}),storage:{get:(k,f)=>k==='auth'?auth:k==='user'?user:structuredClone(store[k]??f),set:(k,x)=>{store[k]=structuredClone(x);return true},delete:k=>delete store[k],clearWorkspace:()=>{}},imageURL:()=>'',analyticsHTML:()=>fs.readFileSync('analytics-modal.html','utf8'),reload:()=>{},quit:()=>{},maintenance:()=>{},onReload:()=>{},onMenu:()=>{}};
 w.URL.createObjectURL=()=>'';w.URL.revokeObjectURL=()=>{};w.alert=()=>{};w.confirm=()=>true;
 // Execute the actual packaged script order, including inline login and modal setup.
 for(const script of Array.from(w.document.scripts)){
   const f=script.getAttribute('src');try{w.eval(f?fs.readFileSync(f,'utf8'):script.textContent)}catch(e){errors.push((f||'inline')+': '+e.stack)}
 }
 await new Promise(r=>setTimeout(r,1800));
 return d;
 }
 let d=await open(),w=d.window,$=w.$;assert($,'jQuery missing');console.log('DOM errors:',errors);
 console.log('sales shelf', $('#parent .box').length, 'title', $('title').text(), 'store', $('#store-name').text());
 assert.equal($('#parent .box').length,1,'product shelf loaded');
 assert.equal($('#store-name').text(),'Synthetic Store');
 let good=0;function check(name,value){assert(value,name);good++;console.log('PASS',name)}
 $('#payablePrice').val('100');$('#payment').val('150');$('body').calculateChange();check('Cash change',$('#change').text()==='50');
 $('#payment').val('99');$('body').calculateChange();check('Underpaid cash confirmation hidden',$('#confirmPayment').css('display')==='none');
 check('Only Cash and M-PESA are offered',$('#paymentModel [data-payment-method]').map((_,el)=>$(el).attr('data-payment-method')).get().join(',')==='Cash,M-PESA');
 $('#mpesa').trigger('click');check('M-PESA code field visible',$('#mpesaInfo').css('display')!=='none');
 check('M-PESA sets exact payable amount and disables cash keypad',$('#payment').val()==='100'&&$('#payment-keypad').css('display')==='none'&&$('#change').text()==='0');
 $('#paymentInfo').val('1234').trigger('input');check('Invalid M-PESA code prevents confirmation',$('#confirmPayment').css('display')==='none'&&$('#mpesa-reference-error').css('display')!=='none');
 $('#paymentInfo').val('TESTMPESA01').trigger('input');check('Valid M-PESA code permits confirmation',$('#confirmPayment').css('display')!=='none');
 $('#cash').trigger('click');check('Cash hides M-PESA reference',$('#mpesaInfo').css('display')==='none');
 check('Switch to cash clears assumed tender and reference',$('#payment').val()===''&&$('#paymentInfo').val()===''&&$('#confirmPayment').css('display')==='none'&&$('#payment-keypad').css('display')!=='none');
 $('body').append('<div class="order"><span class="ref_number">Audit Match [</span></div><div class="order"><span class="ref_number">Audit Match [</span></div>');
 $('#holdOrderInput').val('[').trigger('input');check('Held search literal punctuation and repeated match',$('.order').filter((_,e)=>$(e).css('display')!=='none').length===2);
 $('body').append('<div class="customer-order"><span class="customer_name">Synthetic Person</span></div><div class="customer-order"><span class="customer_name">Synthetic Person</span></div>');
 $('#holdCustomerOrderInput').val('Synthetic').trigger('input');check('Customer order repeated match',$('.customer-order').filter((_,e)=>$(e).css('display')!=='none').length===2);
 $('#parent .box').first().trigger('click');await new Promise(r=>setTimeout(r,350));check('Product loaded into cart',$('#cartTable .slip-line').length===1);
 $('#inputDiscount').val('10').calculateCart();
 const reportDate=w.moment().format('YYYY-MM-DD');
 w.POSReports.setDates(reportDate,reportDate);
 d.window.close();d=await open();w=d.window;$=w.$;
 check('Refresh restores cart and discount',$('#cartTable .slip-line').length===1&&$('#inputDiscount').val()==='10');
 check('Refresh restores reporting dates',w.POSReports.filters().start===reportDate&&w.POSReports.filters().end===reportDate);
 $('#payButton').trigger('click');await new Promise(r=>setTimeout(r,150));
 $('#mpesa').trigger('click');$('#paymentInfo').val('testmpesa01').trigger('input');
 check('Discounted M-PESA sale has exact payable amount',Number($('#payment').val())===90);
 $('#confirmPayment').trigger('click');await new Promise(r=>setTimeout(r,450));
 const ledger=(await r('GET','/api/all')).data;check('M-PESA checkout creates one paid sale',ledger.length===1&&ledger[0].payment_type==='M-PESA'&&ledger[0].payment_info==='TESTMPESA01'&&Number(ledger[0].change)===0);
 check('Receipt identifies M-PESA and receipt code',$('#viewTransaction').text().includes('M-PESA receipt code')&&$('#viewTransaction').text().includes('TESTMPESA01'));
 const remaining=(await r('GET','/api/inventory/products')).data;check('UI checkout reduces stock exactly once',Number(remaining[0].quantity)===29);
 check('Checkout applies restored discount',Number(ledger[0].total)===90);
 $('#transactions').trigger('click');await new Promise(r=>setTimeout(r,500));
 check('Ledger identifies payment method and receipt code',$('#transaction_list').text().includes('M-PESA')&&$('#transaction_list').text().includes('TESTMPESA01'));
 const dashboard=(await r('GET','/analytics/dashboard?start='+reportDate+'&end='+reportDate+'&status=1')).data;
 check('Ledger and Insights agree on real checkout',Number(dashboard.summary.totalRevenue)===90&&$('#total_sales #counter').text().includes('90.00')&&$('#total_transactions #counter').text()==='1');
 d.window.close();d=await open();w=d.window;$=w.$;
 check('Refresh after checkout does not restore sold cart',$('#cartTable .slip-line').length===0);
 check('Refresh reopens ledger with correct totals',$('#total_sales #counter').text().includes('90.00')&&$('#total_transactions #counter').text()==='1');
 check('Application has no renderer execution errors',errors.length===0);
 d.window.close();console.log('TOTAL '+good+' pass');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(async()=>{await req('./sync/service').stop();await server.close();fs.rmSync(root,{recursive:true,force:true});process.exit(process.exitCode||0)});
