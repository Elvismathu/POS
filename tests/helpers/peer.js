const fs=require('fs'),path=require('path'),Module=require('module');
const root=process.argv[2];process.env.POS_LINK_PORT=process.argv[3];process.env.PORT='0';
fs.mkdirSync(path.join(root,'pos','uploads'),{recursive:true});
const original=Module._load;Module._load=function(id,...args){if(id==='electron')return {app:{getPath:()=>root}};return original.call(this,id,...args)};
const server=require('../../server');server.ready.then(()=>console.log('READY '+process.env.PORT)).catch(e=>{console.error(e);process.exit(1)});
