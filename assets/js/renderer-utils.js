window.POSUtils={
 DATE_FORMAT:'DD-MMM-YYYY',
 moneyFormat:(amount,locale='en-US')=>new Intl.NumberFormat(locale,{maximumFractionDigits:2}).format(Number(amount)||0),
 isExpired:value=>{const d=moment.isMoment(value)?value:moment(value,['DD-MMM-YYYY','YYYY-MM-DD'],true);return !d.isValid()||d.isSameOrBefore(moment(),'day')},
 daysToExpire:value=>{const d=moment.isMoment(value)?value:moment(value,['DD-MMM-YYYY','YYYY-MM-DD'],true);return d.isValid()?Math.max(0,d.startOf('day').diff(moment().startOf('day'),'days')):0},
 getStockStatus:(q,min)=>Number(q)<=0?0:Number(q)<=Number(min)?-1:1,
 checkFileExists:value=>!!value,
 setContentSecurityPolicy:()=>{}
};
