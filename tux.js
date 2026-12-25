(function (root) {
  'use strict';

  // An original procedural, ray-rendered interpretation of the Linux mascot.
  // Every occupied terminal cell is the nearest intersection with volumetric
  // geometry, projected at the current three-axis orientation.
  const COLS = 72, ROWS = 40;
  const ramp = ' .:-=+*#%@';
  const palette = {
    charcoal: ['#596373','#6d798b','#8290a4','#9aa8ba'],
    white: ['#b4bdca','#d0d7e1','#edf2f7','#ffffff'],
    gold: ['#a17531','#cf9b42','#f0c674','#ffe3a0'],
    amber: ['#78552a','#ae813e','#e2ac50','#f4ca78'],
    black: ['#26303c','#303c4a','#404d5c','#505a68']
  };

  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const length = a => Math.sqrt(dot(a,a));
  const unit = a => {const n=length(a)||1;return [a[0]/n,a[1]/n,a[2]/n];};
  const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
  const add = (a,b) => [a[0]+b[0],a[1]+b[1],a[2]+b[2]];
  const mul = (a,s) => [a[0]*s,a[1]*s,a[2]*s];
  const identity = [1,0,0,0,1,0,0,0,1];
  function rotate(x,y,z) {
    const cx=Math.cos(x),sx=Math.sin(x),cy=Math.cos(y),sy=Math.sin(y),cz=Math.cos(z),sz=Math.sin(z);
    return [cz*cy,cz*sy*sx-sz*cx,cz*sy*cx+sz*sx,
            sz*cy,sz*sy*sx+cz*cx,sz*sy*cx-cz*sx,
            -sy,cy*sx,cy*cx];
  }
  function apply(m,v) {return [m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];}
  function inverse(m,v) {return [m[0]*v[0]+m[3]*v[1]+m[6]*v[2],m[1]*v[0]+m[4]*v[1]+m[7]*v[2],m[2]*v[0]+m[5]*v[1]+m[8]*v[2]];}
  function primitive(center,radius,material,orientation=identity) {
    return {center,radius,material,orientation,invRadius:radius.map(r=>1/r),normalScale:radius.map(r=>1/(r*r))};
  }

  // Volume geometry: seated body, inset pale chest, rounded head, flippers,
  // paired eyes and pupils, bill, and two splayed feet.
  const model=[
    primitive([0,-.37,-.03],[.79,.97,.68],'charcoal'),
    primitive([0,.71,.055],[.57,.58,.53],'charcoal'),
    primitive([0,-.31,.39],[.55,.78,.34],'white'),
    primitive([-.72,-.28,-.02],[.20,.58,.32],'charcoal',rotate(-.10,0,-.35)),
    primitive([.72,-.28,-.02],[.20,.58,.32],'charcoal',rotate(-.10,0,.35)),
    primitive([-.20,.805,.46],[.185,.245,.153],'white',rotate(0,-.22,-.08)),
    primitive([.20,.805,.46],[.185,.245,.153],'white',rotate(0,.22,.08)),
    primitive([-.153,.815,.590],[.078,.128,.067],'black'),
    primitive([.153,.815,.590],[.078,.128,.067],'black'),
    primitive([-.170,.862,.645],[.030,.036,.022],'white'),
    primitive([.135,.862,.645],[.030,.036,.022],'white'),
    primitive([0,.55,.575],[.31,.14,.31],'gold',rotate(.05,0,0)),
    primitive([0,.46,.555],[.255,.085,.245],'amber'),
    primitive([-.365,-1.235,.30],[.39,.165,.46],'gold',rotate(-.06,-.27,.04)),
    primitive([.365,-1.235,.30],[.39,.165,.46],'gold',rotate(-.06,.27,-.04))
  ];

  const camera=[0,0,5.9], light=unit([-.52,.79,.92]);
  function intersect(origin,dir,shape) {
    const o=inverse(shape.orientation,sub(origin,shape.center));
    const d=inverse(shape.orientation,dir);
    const p=[o[0]*shape.invRadius[0],o[1]*shape.invRadius[1],o[2]*shape.invRadius[2]];
    const v=[d[0]*shape.invRadius[0],d[1]*shape.invRadius[1],d[2]*shape.invRadius[2]];
    const a=dot(v,v), b=dot(p,v), c=dot(p,p)-1;
    const disc=b*b-a*c;
    if(disc<0)return null;
    const t=(-b-Math.sqrt(disc))/a;
    if(t<=0)return null;
    return {t,o,d};
  }
  function renderFrame(seconds=0) {
    // Three independent angular velocities produce a genuinely diagonal,
    // continuously changing orientation rather than a turntable or flip.
    const rotation=rotate(.10+seconds*.34,.17+seconds*.57,-.05+seconds*.23);
    const origin=inverse(rotation,camera);
    const rows=[];
    const height=3.72,width=height*(COLS*.60/ROWS);
    for(let row=0;row<ROWS;row++){
      const cells=[];
      for(let col=0;col<COLS;col++){
        const x=((col+.5)/COLS-.5)*width;
        const y=(.5-(row+.5)/ROWS)*height;
        const ray=inverse(rotation,[x,y,-camera[2]]);
        let best=Infinity, picked=null, collision=null;
        for(const shape of model){const result=intersect(origin,ray,shape);if(result&&result.t<best){best=result.t;picked=shape;collision=result;}}
        if(!picked){cells.push({char:' ',color:'',material:''});continue;}
        const pos=add(collision.o,mul(collision.d,collision.t));
        const normal=unit(apply(rotation,apply(picked.orientation,pos.map((p,i)=>p*picked.normalScale[i]))));
        const brightness=.25+.75*Math.max(0,dot(normal,light));
        const shade=Math.min(3,Math.floor(brightness*4));
        const materialBrightness=picked.material==='white'?Math.max(.56,brightness):picked.material==='gold'||picked.material==='amber'?Math.max(.40,brightness):brightness;
        const density=Math.max(2,Math.min(ramp.length-1,Math.floor(materialBrightness*(ramp.length-1))));
        cells.push({char:picked.material==='black'?'#':ramp[density],color:palette[picked.material][shade],material:picked.material});
      }
      rows.push(cells);
    }
    return rows;
  }
  function toHTML(rows) {
    return rows.map(row=>{
      let text='', color=null, buffer='';
      function flush(){if(!buffer)return;text+=color?`<span style="color:${color}">${buffer}</span>`:buffer;buffer='';}
      for(const cell of row){if(cell.color!==color){flush();color=cell.color;}buffer+=cell.char;}
      flush();return text;
    }).join('\n');
  }

  let active=null,start=0,last=0,raf=0;
  function animate(time) {
    if(!active?.isConnected){active=null;raf=0;return;}
    if(time-last>=1000/24){active.innerHTML=toHTML(renderFrame((time-start)/1000));last=time;}
    raf=requestAnimationFrame(animate);
  }
  function mount(element) {
    active=element;start=performance.now();last=0;
    if(raf)cancelAnimationFrame(raf);
    element.innerHTML=toHTML(renderFrame(0));
    raf=requestAnimationFrame(animate);
  }
  const api={mount,renderFrame,toHTML};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.TuxAscii=api;
})(typeof window==='undefined'?globalThis:window);
