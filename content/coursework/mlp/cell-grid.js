// A terminal cell buffer independent of the DOM and MLP model.
export class CellGrid {
  constructor(cols,rows){
    this.cols=cols;this.rows=rows;
    this.cells=Array.from({length:rows},()=>Array.from({length:cols},()=>null));
  }
  get(x,y){return this.cells[y]?.[x]??null;}
  put(x,y,ch,fg,bg=null){
    if(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<this.cols&&y>=0&&y<this.rows){
      this.cells[y][x]={ch,fg,bg};
    }
  }
  text(x,y,value,fg,bg=null){
    x=Math.round(x);y=Math.round(y);
    for(const ch of String(value))this.put(x++,y,ch,fg,bg);
  }
  // Bresenham rasterization on the character lattice, not the pixel plane.
  line(x0,y0,x1,y1,fg,{thick=false,merge=false}={}){
    x0=Math.round(x0);y0=Math.round(y0);x1=Math.round(x1);y1=Math.round(y1);
    const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;
    let err=dx+dy,previous='·';
    while(true){
      if(x0===x1&&y0===y1){this.put(x0,y0,previous,fg);break;}
      const e2=2*err;let nx=x0,ny=y0;
      if(e2>=dy){err+=dy;nx+=sx}
      if(e2<=dx){err+=dx;ny+=sy}
      const ch=nx===x0?(thick?'┃':'│'):ny===y0?(thick?'━':'─'):(nx-x0)*(ny-y0)>0?'╲':'╱';
      const old=this.get(x0,y0);
      this.put(x0,y0,merge&&old&&old.ch!==ch?'┼':ch,fg);
      previous=ch;x0=nx;y0=ny;
    }
  }
  box(x,y,w,h,fg){
    if(w<2||h<2)return;
    this.text(x,y,'┌'+'─'.repeat(w-2)+'┐',fg);
    this.text(x,y+h-1,'└'+'─'.repeat(w-2)+'┘',fg);
    for(let i=1;i<h-1;i++){this.put(x,y+i,'│',fg);this.put(x+w-1,y+i,'│',fg)}
  }
}
export function unitToCell(value,count){return Math.min(count-1,Math.max(0,Math.floor((value+1)*count/2)));}
export function fieldAt(field,resolution,x,y,width,height){
  const col=Math.min(resolution-1,Math.max(0,Math.floor((x+.5)*resolution/width)));
  const row=Math.min(resolution-1,Math.max(0,Math.floor((y+.5)*resolution/height)));
  return field[row*resolution+col];
}
