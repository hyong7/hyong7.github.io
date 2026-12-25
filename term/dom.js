export function el(tag, cls, text) {
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text!==undefined)node.textContent=text;
  return node;
}
export function cmd(label,command) {
  const button=el('button','cmd',label);
  button.type='button';button.dataset.cmd=command;
  return button;
}
export function validUrl(s) {
  try {return /^(https?):$/.test(new URL(s).protocol);}catch{return false;}
}
