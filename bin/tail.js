import {sliceInput} from '../shell/slice.js';
export default {name:'tail',usage:'tail [-n N | -c N] [FILE...]',summary:'Output the last part of files.',run:(ctx,argv)=>sliceInput(ctx,argv,true)};
