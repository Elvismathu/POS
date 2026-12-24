'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const sync=(channel,...args)=>ipcRenderer.sendSync(channel,...args);
contextBridge.exposeInMainWorld('POSBridge',{
 environment:()=>sync('pos-environment'),
 storage:{
  get:(key,fallback)=>sync('pos-storage','get',key,fallback),
  set:(key,value)=>sync('pos-storage','set',key,value),
  delete:key=>sync('pos-storage','delete',key),
  clearWorkspace:()=>sync('pos-storage','clear-workspace')
 },
 imageURL:name=>sync('pos-image-url',name),
 analyticsHTML:()=>sync('pos-analytics-html'),
 reload:()=>ipcRenderer.send('app-reload'),
 quit:()=>ipcRenderer.send('app-quit'),
 maintenance:action=>ipcRenderer.invoke('pos-maintenance',action),
 onReload:cb=>ipcRenderer.on('app-reload-done',()=>cb()),
 onMenu:cb=>ipcRenderer.on('click-element',(_,id)=>cb(id))
});
