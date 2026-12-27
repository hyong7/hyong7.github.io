// Fixed-axis, two-level tiling: two columns, each with at most two rows.
// An optional reader replaces a whole opposite column without removing its
// underlying shells. Empty columns are retained logically, so DOM never moves.
export function createPaneLayout(initial){
  const columns=[[initial],[]];
  const replacements=[null,null];
  const snapshot=()=>columns.map((column,i)=>replacements[i]?[replacements[i]]:column.slice());
  const leaves=()=>snapshot().flat();
  const all=()=>columns.flatMap((column,i)=>replacements[i]?[...column,replacements[i]]:column);
  const contains=pane=>all().includes(pane);
  const locate=pane=>{
    const visible=snapshot();
    for(let column=0;column<visible.length;column++){
      const row=visible[column].indexOf(pane);
      if(row!==-1)return {column,row};
    }
    return null;
  };
  function planSplit(pane,axis){
    const position=locate(pane);
    if(!position||replacements[position.column])return null;
    const {column}=position,other=1-column;
    const next=!replacements[other]&&columns[other].length===0?{column:other,row:0,axis:'horizontal'}:
      columns[column].length===1?{column,row:1,axis:'vertical'}:null;
    return next&&(!axis||axis===next.axis)?next:null;
  }
  function split(origin,pane,axis){
    if(contains(pane))throw Error('pane already exists');
    const next=planSplit(origin,axis);
    if(!next)throw Error('tmux: split limit reached or direction unavailable');
    columns[next.column].push(pane);
    return next;
  }
  function replaceOpposite(origin,pane){
    const position=locate(origin);
    if(!position||replacements[position.column])throw Error('open: source pane unavailable');
    if(contains(pane))throw Error('pane already exists');
    const column=1-position.column,previous=replacements[column];
    replacements[column]=pane;
    return {column,previous};
  }
  function neighbor(pane,direction){
    const position=locate(pane);
    if(!position)return null;
    const visible=snapshot(),{column,row}=position,own=visible[column],other=visible[1-column];
    if(direction==='up')return own[row-1]??null;
    if(direction==='down')return own[row+1]??null;
    if((direction==='left'&&column===1)||(direction==='right'&&column===0)){
      return other[Math.min(row,other.length-1)]??null;
    }
    if(direction==='switch'){
      const all=leaves();
      return all[(all.indexOf(pane)+1)%all.length];
    }
    return null;
  }
  function remove(pane){
    const replaced=replacements.indexOf(pane);
    if(pane!=null&&replaced!==-1){
      replacements[replaced]=null;
      const visible=snapshot();
      return {column:replaced,next:visible[replaced][0]??visible[1-replaced][0]};
    }
    // A reader must never be the only remaining session. Covered shells can
    // also finish asynchronously, so removal works on their base identity.
    if(columns.flat().length===1)return null;
    const column=columns.findIndex(group=>group.includes(pane));
    if(column===-1)return null;
    const row=columns[column].indexOf(pane);columns[column].splice(row,1);
    const visible=snapshot(),own=visible[column],other=visible[1-column];
    return {column,next:own[Math.min(row,own.length-1)]??other[Math.min(row,other.length-1)]};
  }
  return {leaves,all,contains,snapshot,locate,planSplit,split,replaceOpposite,neighbor,remove};
}
