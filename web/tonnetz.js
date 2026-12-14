// Eingabe wie in synchron.py, 16 kHz mono. Radix-2-FFT für lokale Audiodateien.
const soundRig=(()=>{
 const m=soundModel, size=512, bands=m.edges.length
 const table=f=>Float64Array.from({length:size},(_,i)=>f(i))
 const hann=table(i=>.5-.5*Math.cos(2*Math.PI*i/(size-1)))
 const cos=table(i=>Math.cos(2*Math.PI*i/size)),sin=table(i=>-Math.sin(2*Math.PI*i/size))
 const reverse=table(i=>{
  let j=0
  for(let b=1;b<size;b*=2){j=2*j+(i&1);i>>=1}
  return j
 })
 function spectrum(signal){
  const re=table(()=>0),im=table(()=>0),rows=[]
  for(let start=0;start<signal.length;start+=640){
   const row=new Float64Array(bands)
   for(const base of [start-96,start+224]){
    im.fill(0)
    for(let i=0;i<size;i++)re[reverse[i]]=hann[i]*(signal[base+i]||0)
    for(let h=1;h<size;h*=2){
     const step=size/(2*h)
     for(let i=0;i<size;i+=2*h)for(let k=0;k<h;k++){
      const a=i+k,b=a+h,t=k*step
      const x=cos[t]*re[b]-sin[t]*im[b],y=cos[t]*im[b]+sin[t]*re[b]
      re[b]=re[a]-x;im[b]=im[a]-y
      re[a]+=x;im[a]+=y
     }
    }
    for(let j=1;j<bands;j++)for(let k=m.edges[j-1];k<m.edges[j];k++)
     row[j]+=re[k]*re[k]+im[k]*im[k]
   }
   for(let b=1;b<bands;b++)row[0]+=row[b]
   rows.push(row)
  }
  for(let j=0;j<bands;j++){
   const values=Float64Array.from(rows,row=>row[j]).sort()
   const peak=Math.max(1e-8,values[Math.floor(.95*rows.length)])
   for(const row of rows)row[j]=Math.log(Math.min(10,Math.max(1e-5,row[j]/peak)))
  }
  return rows
 }

 function infer(rows){
  const normalized=rows.map(row=>row.map((v,i)=>(v-m.mean[i])/m.std[i]))
  const x=new Float64Array(m.times.length*bands)
  return normalized.map((_,k)=>{
   for(let i=0;i<m.times.length;i++)
    x.set(normalized[Math.max(0,Math.min(rows.length-1,k+m.times[i]))],i*bands)
   const output=m.offset.slice()
   for(let i=0;i<m.bias.length;i++){
    let v=m.bias[i]
    for(let j=0;j<m.arms[i].length;j++)v+=x[m.arms[i][j]]*m.weights[i][j]
    v=Math.tanh(v)
    for(let j=0;j<output.length;j++)output[j]+=v*m.out[i][j]
   }
   return output
  })
 }

 function prepare(rows){
  const z=infer(rows)
  // Andere Stimme, anderes Gesicht. Bewegungsumfang aus dem Bildatlas.
  const cols=[0,1,4,5], {mean,std}=motionData.model
  return z.map((_,i)=>cols.map((c,j)=>{
   const smoothed=((z[i-1]||z[i])[j]+2*z[i][j]+(z[i+1]||z[i])[j])/4
   return mean[c]+std[c]*Math.max(-2,Math.min(2,smoothed))
  }))
 }
 samples.forEach((s,i)=>s.sound=prepare(m.examples[i]))
 return {prepare,infer,spectrum}
})()
