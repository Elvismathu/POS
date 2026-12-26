'use strict';
// New sales accept these methods only. Historic records are never remapped.
const CASH='Cash', MPESA='M-PESA';
const isSupported=method=>method===CASH||method===MPESA;
const REFERENCE_ERROR='Enter only the M-PESA receipt code (letters and numbers, up to 32 characters), not a phone number or PIN.';
function normalizeReference(value){
  if(value==null||value==='')return '';
  if(typeof value!=='string')throw new Error(REFERENCE_ERROR);
  const code=value.trim().toUpperCase();
  if(!code)return '';
  if(!/^[A-Z0-9]{1,32}$/.test(code)||!/[A-Z]/.test(code)||!/[0-9]/.test(code))throw new Error(REFERENCE_ERROR);
  return code;
}
module.exports={CASH,MPESA,isSupported,normalizeReference,REFERENCE_ERROR};
