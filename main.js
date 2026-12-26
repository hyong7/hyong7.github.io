import {readText,loadConfig,applyTheme} from './shell/config.js?v=radio-1';
import {createTerminal} from './term/view.js?v=core-2';
import {createWorkspace} from './wm/manager.js?v=core-2';
import {startShell} from './shell/main.js?v=core-2';
import {renderStartupError} from './term/startup.js';

async function main() {
  const root=document.querySelector('#app');
  let term,wm;
  try{
    const config=await loadConfig(readText);
    const {shell,theme}=config;
    document.title=shell.title;
    document.querySelector('meta[name="description"]').content=shell.description;
    applyTheme(theme,document.documentElement);
    term=createTerminal(shell);
    wm=createWorkspace(root,term);
    await startShell({config,readText,term,wm});
  }catch(error){
    console.error(error);if(wm)wm.dispose();else term?.dispose();
    renderStartupError(root,error,()=>location.reload());
  }
}
void main();
