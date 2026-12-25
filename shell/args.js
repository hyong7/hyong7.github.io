export class UsageError extends Error {
  constructor(message) { super(message); this.code = 2; }
}

// Option names map to a flag or [flag, takesArgument]. Supports GNU-style
// long options, clustered short options, attached values and the -- marker.
export function options(argv, spec = {}) {
  const flags = new Map(), operands = [];
  let literal = false;
  function set(key, attached, i) {
    if (!(key in spec)) throw new UsageError(`unrecognized option '${key}'`);
    const def = spec[key], [name, takesValue] = Array.isArray(def) ? def : [def, false];
    if (takesValue) {
      if (attached === undefined) {
        if (i+1 >= argv.length) throw new UsageError(`option '${key}' requires an argument`);
        attached = argv[++i];
      }
      flags.delete(name); flags.set(name, attached);
    } else {
      if (attached !== undefined) throw new UsageError(`option '${key}' does not allow an argument`);
      flags.delete(name); flags.set(name, true);
    }
    return i;
  }
  for (let i=0; i<argv.length; i++) {
    const arg=argv[i];
    if (literal || arg==='-' || !arg.startsWith('-')) { operands.push(arg); continue; }
    if (arg==='--') { literal=true; continue; }
    if (arg.startsWith('--')) {
      const at=arg.indexOf('=');
      i=set(at<0?arg:arg.slice(0,at),at<0?undefined:arg.slice(at+1),i);
    } else {
      for (let j=1;j<arg.length;j++) {
        const key='-'+arg[j], def=spec[key];
        if (Array.isArray(def)&&def[1]) {
          i=set(key,arg.slice(j+1)||undefined,i); break;
        }
        i=set(key,undefined,i);
      }
    }
  }
  return {flags, operands};
}
export function noOperands(argv) {
  const {operands}=options(argv);
  if (operands.length) throw new UsageError(`extra operand '${operands[0]}'`);
}
export function numeric(s, label='count') {
  if (!/^\d+$/.test(String(s)) || !Number.isSafeInteger(Number(s))) throw new UsageError(`invalid ${label}: '${s}'`);
  return Number(s);
}
export function lines(text) { return text.match(/[^\n]*\n|[^\n]+$/g)||[]; }
export function bytes(text) { return new TextEncoder().encode(text).length; }
export function result(stdout='',code=0,stderr='') { return {stdout:String(stdout),code,stderr:String(stderr)}; }
