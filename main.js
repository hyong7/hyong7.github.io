import {readText,loadConfig,applyTheme} from './shell/config.js';
import {createTerminal} from './term/view.js';
import {createWorkspace} from './wm/manager.js?v=split-open-1';
import {startShell} from './shell/main.js?v=split-open-1';

async function main() {
  const config = await loadConfig(readText);
  const {shell,theme}=config;
  document.title=shell.title;
  document.querySelector('meta[name="description"]').content=shell.description;
  applyTheme(theme,document.documentElement);
  const term=createTerminal(shell);
  const wm=createWorkspace(document.querySelector('#app'),term);
  await startShell({config,readText,term,wm});
}
main().catch(console.error);
