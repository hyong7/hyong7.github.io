import {renderStartupError} from './term/startup.js';

async function main() {
  const root=document.querySelector('#app');
  let term,wm;
  try{
    // Load the application graph inside the recovery boundary: failed module
    // downloads or incompatible cached modules should not leave a blank page.
    const [{readText,loadConfig,applyTheme},{createTerminal},{createWorkspace},{startShell}]=await Promise.all([
      import('./shell/config.js'),
      import('./term/view.js'),
      import('./wm/manager.js'),
      import('./shell/main.js')
    ]);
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
