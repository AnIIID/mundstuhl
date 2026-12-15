/* Alle Koordinaten in Pixeln des 512er Porträts. Ein gemeinsames Netz für
   Haut und Mund, nur die Texturkoordinaten unterscheiden sich. */
async function createNora(canvas,profile){
 const gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true,alpha:false})
 if(!gl)throw Error('WebGL 2 fehlt')
 const program=gl.createProgram()
 function shader(type,source){
  const s=gl.createShader(type)
  gl.shaderSource(s,'#version 300 es\n'+source)
  gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(program,s)
 }
 shader(gl.VERTEX_SHADER,`
 layout(location=0) in vec2 target;
 layout(location=1) in vec2 skin;
 layout(location=2) in vec2 lips;
 uniform vec2 center;
 out vec2 uv, patchUV;
 void main(){
   gl_Position=vec4((target/256.-1.)*vec2(1.,-1.),0.,1.);
   uv=skin/512.;
   patchUV=(lips-center)/vec2(160.,128.)+.5;
 }`)
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 in vec2 uv,patchUV;
 uniform sampler2D portrait, mouth;
 out vec4 color;
 void main(){
   float d=length((patchUV-.5)*vec2(2.15,2.1));
   color=mix(texture(mouth,patchUV),texture(portrait,uv),smoothstep(.72,.99,d));
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 gl.uniform2fv(gl.getUniformLocation(program,'center'),profile.center)
 gl.uniform1i(gl.getUniformLocation(program,'mouth'),1)
 const indices=[]
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const i=y*65+x
  indices.push(i,i+1,i+65,i+1,i+66,i+65)
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW)
 const buffers=[0,1,2].map(i=>{
  const b=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,b)
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,2,gl.FLOAT,false,0,0)
  return b
 })
 function upload(i,data){
  gl.bindBuffer(gl.ARRAY_BUFFER,buffers[i])
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)
 }
 async function texture(src){
  const im=new Image()
  im.src=src
  await im.decode()
  const t=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,t)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  return t
 }
 function mesh(encoded){
  const delta=new Int16Array(Uint8Array.from(atob(encoded),c=>c.charCodeAt(0)).buffer)
  return Float32Array.from(delta,(v,i)=>8*(i%2?Math.floor(i/130):(i/2)%65)+v/1024)
 }
 const samples=await Promise.all(profile.samples.map(async ([gap,width,img,data])=>
  ({gap,width,tex:await texture(img),xy:mesh(data)})))
 const shapes=profile.profiles.map(([gap,width,data])=>({gap,width,xy:mesh(data)}))
 await texture(profile.portrait)
 gl.activeTexture(gl.TEXTURE1)
 upload(1,samples[0].xy)
 const target=new Float32Array(samples[0].xy.length)
 return (cues,t,strength,{opening=1,spread=1,chinGain=1,cheekGain=1}={})=>{
  const weights=new Float32Array(shapes.length)
  for(let j=-2;j<=2;j++){
   const code=cues.findLast(([start])=>start<=t+j*.04+1e-6)?.[1]??'X'
   weights[profile.codes.indexOf(code)]+=[1,4,6,4,1][j+2]/16
  }
  target.fill(0)
  let gap=0,width=0
  shapes.forEach((s,i)=>{
   const w=weights[i]
   if(!w)return
   gap+=w*s.gap
   width+=w*s.width
   for(let j=0;j<target.length;j++)target[j]+=w*s.xy[j]
  })
  const score=s=>(gap-s.gap)**2+.18*(width-s.width)**2
  const best=samples.reduce((a,b)=>score(a)<=score(b)?a:b)
  // Für die Gegenprobe nur die Umgebung des Mundes stilllegen.
  if(!strength||opening!==1||spread!==1||chinGain!==1||cheekGain!==1)for(let i=0;i<target.length;i+=2){
   const xy=samples[0].xy
   const r=Math.hypot((xy[i]-profile.center[0])/78,(xy[i+1]-profile.center[1])/56)
   const f=Math.max(0,Math.min(1,(r-.85)*3))
   const chin=Math.max(0,Math.min(1,(xy[i+1]-profile.center[1]-16)/40))
   const gain=strength?cheekGain+(chinGain-cheekGain)*chin:0
   for(let j=i;j<=i+1;j++)target[j]+=f*(1-gain)*(xy[j]-target[j])
   // Lokale Skalierung um die Lippenmitte, mit weichem Übergang zur Haut.
   const fade=Math.max(0,Math.min(1,(1.5-r)/.85))
   target[i]+=fade*(spread-1)*(target[i]-profile.center[0])
   target[i+1]+=fade*(opening-1)*(target[i+1]-profile.center[1])
  }
  upload(0,target)
  upload(2,best.xy)
  gl.bindTexture(gl.TEXTURE_2D,best.tex)
  gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
 }
}
