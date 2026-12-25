import {noOperands} from '../shell/args.js';
import {flattenMusic} from '../shell/music.js?v=music-1';

export default {name:'music',usage:'music',summary:'Open the terminal music player.',async run(ctx,argv){
  noOperands(argv);
  if(ctx.direct){await ctx.ui.music();return '';}
  return flattenMusic(ctx.music).map(track=>track.artist+' - '+track.title).join('\n')+'\n';
}};
