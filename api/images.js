'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),multer=require('multer'),{fail}=require('./common');
const dir=()=>path.join(process.env.APPDATA,process.env.APPNAME,'uploads');
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:2*1024*1024,files:1,fields:30,fieldSize:8192}}).single('imagename');
function parse(req,res,next){upload(req,res,e=>e?res.status(400).json({error:'Invalid upload',message:e.message}):next())}
// Check magic bytes, image structure and declared MIME. Store under generated safe filename.
function imageType(buf){
 if(buf.length>=33&&buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&buf.toString('ascii',12,16)==='IHDR'&&buf.readUInt32BE(8)===13&&buf.readUInt32BE(16)>0&&buf.readUInt32BE(20)>0&&buf.toString('ascii',buf.length-8,buf.length-4)==='IEND')return {ext:'.png',mime:'image/png'};
 if(buf.length>=12&&buf[0]===255&&buf[1]===216&&buf[2]===255&&buf[buf.length-2]===255&&buf[buf.length-1]===217){
   let i=2;while(i+8<buf.length){if(buf[i++]!==255)break;while(buf[i]===255)i++;let marker=buf[i++];if(marker===0xda||marker===0xd9)break;if(i+2>buf.length)break;let n=buf.readUInt16BE(i);if(n<2||i+n>buf.length)break;if([0xc0,0xc1,0xc2,0xc3].includes(marker)&&n>=8&&buf.readUInt16BE(i+3)>0&&buf.readUInt16BE(i+5)>0)return {ext:'.jpg',mime:'image/jpeg'};i+=n;}
 }
 if(buf.length>=20&&buf.toString('ascii',0,4)==='RIFF'&&buf.toString('ascii',8,12)==='WEBP'&&buf.readUInt32LE(4)+8===buf.length&&['VP8 ','VP8L','VP8X'].includes(buf.toString('ascii',12,16)))return {ext:'.webp',mime:'image/webp'};
 return null;
}
function save(file,old='',remove=false){
 if(!file)return remove?'':old||'';
 const type=imageType(file.buffer);if(!type||!(file.mimetype===type.mime||type.mime==='image/jpeg'&&file.mimetype==='image/jpg'))fail(400,'Upload a valid PNG, JPEG or WebP image.');
 fs.mkdirSync(dir(),{recursive:true});const name=crypto.randomUUID()+type.ext;fs.writeFileSync(path.join(dir(),name),file.buffer,{flag:'wx'});return name;
}
// Old images may still be referenced by synced products; preserve until a safe backup/cleanup.
function discard(name){if(name&&/^[\w.-]+$/.test(name))try{fs.unlinkSync(path.join(dir(),name))}catch{}}
module.exports={parse,save,discard,imageType};
