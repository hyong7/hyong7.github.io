import {el} from './dom.js';

// Every alternate screen uses the same status-bar structure and height.
// Navigation hints can scroll independently; actions remain visible.
export function createStatusBar(hints=[],actions=[]){
  const footer=el('footer','tui-statusbar');
  const shortcuts=el('div','tui-statusbar-hints');
  shortcuts.setAttribute('aria-label','Keyboard shortcuts');
  for(const hint of hints)shortcuts.append(el('span','tui-statusbar-hint',hint));
  footer.append(shortcuts);
  if(actions.length){
    const controls=el('div','tui-statusbar-actions');
    controls.append(...actions);footer.append(controls);
  }
  return footer;
}
