import {el} from './dom.js';

export function renderStartupError(root,error,retry){
  const panel=el('section','startup-error');
  panel.setAttribute('role','alert');
  panel.append(el('h1',null,'Unable to start the terminal'));
  panel.append(el('p',null,error instanceof Error?error.message:String(error)));
  const button=el('button','cmd','Retry');button.type='button';
  button.addEventListener('click',retry);
  panel.append(button);root.replaceChildren(panel);
}
