'use strict';
const {app,dialog}=require('electron'),path=require('path'),fs=require('fs');
const backup=require('../../../shared/backup'),{locked}=require('../../../api/common');
const dbFolderPath=backup.dbDir(),uploadsFolderPath=backup.uploadsDir();
let mainWindow;
function initializeMainWindow(win){mainWindow=win}
function handleClick(id){mainWindow?.webContents.send('click-element',id)}
function showAbout(){dialog.showMessageBox({type:'info',title:'POS',message:'POS '+app.getVersion(),detail:'Pharmacy point of sale by Elvis Mathu.'})}
function getDocs(){dialog.showMessageBox({type:'info',title:'POS help',message:'POS usage',detail:'Sign in, configure store settings, add categories and products, then use Counter to sell. Ledger and Insights share report filters. Use POS Link to connect tills. Administrators can export and restore a backup from File.'})}
function checkForUpdates(){dialog.showMessageBox({type:'info',title:'Updates',message:'Automatic updates are not configured.',detail:'Install the next verified POS Windows release from your trusted project release source. Back up your database first.'})}
async function saveBackupDialog(databases=dbFolderPath,uploads=uploadsFolderPath){
 const result=await dialog.showSaveDialog({title:'Save POS backup',defaultPath:'POS-backup-'+new Date().toISOString().replace(/[:.]/g,'-')+'.zip',filters:[{name:'ZIP',extensions:['zip']}]});
 if(result.canceled||!result.filePath)return false;
 try{
   await locked(()=>backup.createBackup(result.filePath,{databases,uploads}));
   await dialog.showMessageBox({type:'info',title:'Backup Successful',message:'Backup saved.',detail:result.filePath});return true;
 }catch(e){dialog.showErrorBox('Backup Failed',e.message);return false}
}
async function restoreBackupDialog(){
 const selection=await dialog.showOpenDialog({title:'Select POS backup',filters:[{name:'ZIP',extensions:['zip']}],properties:['openFile']});
 if(selection.canceled||!selection.filePaths?.length)return false;
 const confirm=await dialog.showMessageBox({type:'warning',title:'Confirm restore',message:'Replace the active database and uploads with this backup?',detail:'Current data will be retained in a separate recovery directory. POS will restart.',buttons:['Restore','Cancel'],defaultId:1,cancelId:1});
 if(confirm.response!==0)return false;
 let stage;
 try{
   const state=require('../../../sync/context').get().data;if(state.enabled||state.peers.length)throw Error('Disable POS Link and unlink all peers before restoring.');
   stage=await backup.stageRestore(selection.filePaths[0]);
   await require('../../../server').enterMaintenance();
   await locked(async()=>backup.scheduleRestore(stage));
   await dialog.showMessageBox({type:'info',title:'Restore Successful',message:'Backup verified. POS will restart and activate the restored snapshot.'});
   app.relaunch();app.exit(0);return true;
 }catch(e){if(stage)fs.rmSync(stage,{recursive:true,force:true});require('../../../server').leaveMaintenance();dialog.showErrorBox('Restore Failed',e.message);return false}
}
module.exports={showAbout,checkForUpdates,getDocs,initializeMainWindow,handleClick,dbFolderPath,uploadsFolderPath,saveBackupDialog,restoreBackupDialog};
