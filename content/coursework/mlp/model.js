export const layers=[
  {weights:[[.9,-.7],[-.5,.8],[.6,.4],[-.8,-.3]],bias:[.1,.2,-.1,.3]},
  {weights:[[.8,-.6,.4,.7],[-.4,.9,-.7,.5],[.5,.3,.8,-.6]],bias:[.05,-.15,.1]},
  {weights:[[1.1,-.8,.7]],bias:[-.2]}
];
export const activations={relu:x=>Math.max(0,x),tanh:Math.tanh,sigmoid:x=>1/(1+Math.exp(-x))};
export function forward(input,activation='relu'){
  const phi=activations[activation];
  const values=[[...input]];
  for(let i=0;i<layers.length;i++){
    const {weights,bias}=layers[i],previous=values.at(-1);
    const f=i===layers.length-1?activations.sigmoid:phi;
    values.push(weights.map((row,j)=>f(row.reduce((sum,w,k)=>sum+w*previous[k],bias[j]))));
  }
  return values;
}
