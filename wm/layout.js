// Fixed-axis, two-level tiling: two columns, each with at most two rows.
// Empty columns are retained logically, so surviving pane DOM never moves.
export function createPaneLayout(initial){
  const columns=[[initial],[]];
  const leaves=()=>columns.flat();
  const snapshot=()=>columns.map(column=>column.slice());
  const locate=pane=>{
    for(let column=0;column<columns.length;column++){
      const row=columns[column].indexOf(pane);
      if(row!==-1)return {column,row};
    }
    return null;
  };
  function planSplit(pane,axis){
    const position=locate(pane);
    if(!position)return null;
    const {column}=position,other=1-column;
    const next=columns[other].length===0?{column:other,row:0,axis:'horizontal'}:
      columns[column].length===1?{column,row:1,axis:'vertical'}:null;
    return next&&(!axis||axis===next.axis)?next:null;
  }
  function split(origin,pane,axis){
    if(locate(pane))throw Error('pane already exists');
    const next=planSplit(origin,axis);
    if(!next)throw Error('tmux: split limit reached or direction unavailable');
    columns[next.column].push(pane);
    return next;
  }
  function neighbor(pane,direction){
    const position=locate(pane);
    if(!position)return null;
    const {column,row}=position,own=columns[column],other=columns[1-column];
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
    const position=locate(pane);
    if(!position||leaves().length===1)return null;
    const {column,row}=position,own=columns[column];
    own.splice(row,1);
    return {column,next:own[Math.min(row,own.length-1)]??columns[1-column][Math.min(row,columns[1-column].length-1)]};
  }
  return {leaves,snapshot,locate,planSplit,split,neighbor,remove};
}
