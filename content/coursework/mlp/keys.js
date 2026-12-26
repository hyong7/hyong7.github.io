// Map terminal shortcuts without intercepting native control editing or browser shortcuts.
const commands={' ':'run',s:'step',r:'reset','+':'add-layer','=':'add-layer','-':'remove-layer',
  Escape:'pause',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',ArrowUp:'ArrowUp',ArrowDown:'ArrowDown'};
export function terminalCommand(event){
  if(event.ctrlKey||event.altKey||event.metaKey||event.isComposing||event.defaultPrevented)return null;
  const target=event.target;
  if(target?.isContentEditable||target?.closest?.('input,select,textarea'))return null;
  if((event.key===' '||event.key.startsWith('Arrow'))&&target?.closest?.('button,summary,a'))return null;
  const command=Object.hasOwn(commands,event.key)?commands[event.key]:null;
  if(!command||(event.repeat&&!command.startsWith('Arrow')))return null;
  return command;
}
