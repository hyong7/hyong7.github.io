// Use the native Clipboard API when permitted. Older or restricted browsers
// can fall back to a short-lived selection; never report a copy as successful
// unless the browser confirms it.
export async function copyText(text,{clipboard=globalThis.navigator?.clipboard,document=globalThis.document}={}){
  try{
    if(clipboard?.writeText){await clipboard.writeText(text);return true;}
  }catch{}
  if(!document?.body||typeof document.execCommand!=='function')return false;
  const previous=document.activeElement;
  const field=document.createElement('textarea');
  field.value=text;field.readOnly=true;
  field.setAttribute('aria-hidden','true');
  field.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none';
  document.body.append(field);
  try{
    field.focus({preventScroll:true});field.select();
    field.setSelectionRange(0,text.length);
    return document.execCommand('copy')===true;
  }catch{return false;}
  finally{field.remove();previous?.focus?.({preventScroll:true});}
}
