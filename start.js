'use strict';
const {app,BrowserWindow,ipcMain,screen,Menu,dialog}=require('electron');
const path=require('path'),fs=require('fs'),{pathToFileURL}=require('url');
const setupEvents=require('./installers/setupEvents');
if(setupEvents.handleSquirrelEvent()||require('electron-squirrel-startup')){app.quit();return}
if(!app.requestSingleInstanceLock()){app.quit();return}
const Store=require('electron-store'),store=new Store();
// Never keep authentication material or legacy password hashes in renderer config.
store.delete('auth');store.delete('user');
const mem={};let mainWindow=null;
try{if(require('./shared/backup').applyPending(path.join(app.getPath('appData'),require('./package.json').name)))store.delete('workspace')}catch(e){dialog.showErrorBox('Restore requires attention','Previous files have been retained. '+e.message);app.quit();return}
const server=require('./server'),menuController=require('./assets/js/native_menu/menuController');
const auth=require('./api/auth');
const {template}=require('./assets/js/native_menu/menu');
const entry=pathToFileURL(path.join(__dirname,'index.html')).href;
function trusted(event){return mainWindow&&event.sender===mainWindow.webContents&&event.senderFrame?.url===entry}
const allowKey=k=>typeof k==='string'&&(/^(auth|user|settings|palette)$/.test(k)||/^workspace\.[a-zA-Z0-9%_|-]{1,180}$/.test(k));
function handleSync(channel,fn){ipcMain.on(channel,(e,...args)=>{try{e.returnValue=trusted(e)?fn(...args):null}catch(err){console.error('[IPC]',err);e.returnValue=null}})}
handleSync('pos-environment',()=>({appName:process.env.APPNAME,port:process.env.PORT}));
handleSync('pos-storage',(op,k,v)=>{
 if(op==='clear-workspace'){store.delete('workspace');store.delete('settings');delete mem.auth;delete mem.user;return true}
 if(!allowKey(k))return null;
 if(k==='auth'||k==='user'){
  if(op==='get')return mem[k]??v;
  if(op==='set'){mem[k]=v;return true}
  if(op==='delete'){delete mem[k];return true}
  return null;
 }
 if(op==='get')return store.get(k,v);
 if(op==='set'&&JSON.stringify(v)?.length<5e6){store.set(k,v);return true}
 if(op==='delete'){store.delete(k);return true}
 return null;
});
handleSync('pos-image-url',name=>{
 if(typeof name!=='string'||! /^[\w.-]{1,160}$/.test(name)||name.startsWith('.')||! /\.(png|jpe?g|webp)$/i.test(name))return '';
 const root=path.join(process.env.APPDATA,process.env.APPNAME,'uploads'),file=path.join(root,name);
 try{if(!fs.lstatSync(file).isFile())return '';return pathToFileURL(file).href}catch{return ''}
});
handleSync('pos-analytics-html',()=>fs.readFileSync(path.join(__dirname,'analytics-modal.html'),'utf8'));
ipcMain.on('app-quit',e=>{if(trusted(e))app.quit()});
ipcMain.on('app-reload',e=>{if(trusted(e)){mainWindow.webContents.once('did-finish-load',()=>mainWindow?.webContents.send('app-reload-done'));mainWindow.reload()}});
ipcMain.handle('pos-maintenance',async(e,action)=>{
 if(!trusted(e)||!['backup','restore'].includes(action))return false;
 const a=await auth.authenticate(mem.auth?.token);
 if(!a||a.session.mustChange||!auth.admin(a.user)){dialog.showErrorBox('Administrator required','Sign in as administrator before using backup or restore.');return false}
 return action==='backup'?menuController.saveBackupDialog(menuController.dbFolderPath,menuController.uploadsFolderPath):menuController.restoreBackupDialog(menuController.dbFolderPath,menuController.uploadsFolderPath);
});
function createWindow(){
 const {width,height}=screen.getPrimaryDisplay().workAreaSize;
 mainWindow=new BrowserWindow({width,height,frame:true,show:false,backgroundColor:'#0a1f12',webPreferences:{preload:path.join(__dirname,'preload.js'),nodeIntegration:false,contextIsolation:true,sandbox:false,webSecurity:true,allowRunningInsecureContent:false}});
 mainWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 mainWindow.webContents.on('will-navigate',(e,url)=>{if(url!==entry)e.preventDefault()});
 mainWindow.webContents.on('will-attach-webview',e=>e.preventDefault());
 mainWindow.webContents.session.setPermissionRequestHandler((_,__,cb)=>cb(false));
 menuController.initializeMainWindow(mainWindow);
 mainWindow.maximize();mainWindow.once('ready-to-show',()=>mainWindow.show());mainWindow.loadURL(entry);
 mainWindow.on('closed',()=>{mainWindow=null});
}
app.on('second-instance',()=>{if(mainWindow){if(mainWindow.isMinimized())mainWindow.restore();mainWindow.focus()}});
app.whenReady().then(async()=>{await server.ready;Menu.setApplicationMenu(Menu.buildFromTemplate(template));createWindow()}).catch(e=>{dialog.showErrorBox('POS startup failed',String(e.message));app.quit()});
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()});
app.on('activate',()=>{if(!mainWindow)createWindow()});
