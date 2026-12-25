import {noOperands} from '../shell/args.js';
import {flattenMusic} from '../shell/music.js?v=radio-1';

export default {name:'music',usage:'music',summary:'Open the random music radio.',async run(ctx,argv){
  noOperands(argv);
  if(ctx.direct){await ctx.ui.music();return '';}
  return flattenMusic(ctx.music).map(track=>track.artist+' - '+track.title).join('\n')+'\n';
}};
