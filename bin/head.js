import {sliceInput} from '../shell/slice.js';
export default {name:'head',usage:'head [-n N | -c N] [FILE...]',summary:'Output the first part of files.',run:(ctx,argv)=>sliceInput(ctx,argv,false)};
