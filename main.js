import {readText,loadConfig,applyTheme} from './shell/config.js?v=courses-1';
import {createTerminal} from './term/view.js?v=tmux-1';
import {createWorkspace} from './wm/manager.js?v=tmux-esc-1';
import {startShell} from './shell/main.js?v=tmux-esc-1';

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
