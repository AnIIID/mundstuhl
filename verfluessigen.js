// Ein inverses Verschiebungsfeld, genau eine Bildquelle. Erst die horizontale
// Verformung zurückrechnen, dann entlang derselben Quellspalte abtasten.
const liquidRig=(()=>{
 const surface=document.createElement('canvas')
 surface.width=540;surface.height=600
 const gl=surface.getContext('webgl2',{alpha:false,antialias:false})
 const strength=$('#strength'), raw=$('#unwarped')
 const limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
 const loc={}, profiles=lipProfile.map(p=>new Float32Array(p.slice(2)))
 const cache=new WeakMap()
 const fragment=`
 precision highp float;
 uniform highp sampler2D video;
 uniform vec4 skull, shape;
 uniform vec2 edge[41];
 uniform float chin;
 out vec4 color;

 vec2 source(vec2 q){
   float mid=shape.x, radius=shape.y;
   float x=q.x-mid, y=q.y;
   if(y<=7. || y>=169. || abs(x)>=121.)return q;
   // Seitlich verankert. Die Mitte mit den Schneidezähnen bleibt fast starr.
   float width=smoothstep(7.,28.,y)*(1.-smoothstep(41.,89.,y));
   x-=sign(x)*shape.z*smoothstep(4.,39.,abs(x))*(1.-smoothstep(43.,104.,abs(x)))*width;
   float r=abs(x)/radius;
   float k=clamp(20.+20.*x/radius,0.,40.);
   int i=min(39,int(k));
   vec2 lip=mix(edge[i],edge[i+1],k-float(i));
   float span=lip.y;
   float delta=shape.w*span;
   // Mischpixel am Zahnrand bei Kontakt ebenfalls verdecken.
   float pad=1.65*smoothstep(.35,1.,-shape.w)*smoothstep(0.,2.8,span)*(1.-smoothstep(.8,1.,r));
   float pivot=lip.x+.15*delta;
   float gap=max(0.,span+delta);
   float hi=pivot-.5*gap, lo=pivot+.5*gap;
   float pull=chin*(1.-smoothstep(40.,115.,abs(x)));
   float dy;
   if(y<hi){
     dy=(hi-lip.x+.5*span+pad)*smoothstep(7.,hi,y);
   }else if(y>=lo){
     dy=mix(lo-lip.x-.5*span-pad,pull,smoothstep(lo,lo+46.,y));
     dy*=1.-smoothstep(108.,169.,y);
   }else{
     // Beim Schließen fallen verdeckte Zeilen weg. Bei offener Lippe
     // bleibt die Mitte möglichst maßhaltig. Keine zweite Farbprobe.
     float inside=min(span,gap*1.14);
     dy=y-(lip.x+(y-pivot)*inside/gap);
   }
   return vec2(x+mid,y-dy);
 }
 void main(){
   vec2 pix=vec2(gl_FragCoord.x,600.-gl_FragCoord.y);
   vec2 a=skull.zw,b=vec2(-a.y,a.x);
   vec2 d=pix-.5-skull.xy;
   vec2 q=vec2(dot(d,a),dot(d,b))/dot(a,a);
   vec2 shift=source(q)-q;
   vec2 uv=(pix+vec2(0.,60.)+shift.x*a+shift.y*b)/vec2(textureSize(video,0));
   color=all(equal(shift,vec2(0.))) ? texelFetch(video,ivec2(pix)+ivec2(0,60),0) : texture(video,uv);
 }`

 function setup(){
  if(!gl)throw Error('WebGL 2 fehlt')
  const program=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,`
   void main(){
    gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
   }`],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type)
   gl.shaderSource(shader,'#version 300 es\n'+src)
   gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(program,shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  for(const key of ['skull','shape','edge','chin'])loc[key]=gl.getUniformLocation(program,key)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR)
 }
 function goal(data,t){
  if(!data?.cues?.length)return null
  const k=Math.max(0,Math.floor(t*25+.0001)),from=Math.max(0,Math.floor(k/300)*300-4)
  let block=cache.get(data.cues)
  if(!block||block.from!==from||block.sound!==data.sound){
   let rows=motionRig.targets(data,from,from+310)
   if(data.sound?.length)rows=motionRig.soundTargets(data,from,rows)
   cache.set(data.cues,block={from,rows,sound:data.sound})
  }
  return block.rows[k-from]
 }
 function solve(index,target,gain){
  const p=lipProfile[index],f=motionData.features[index]
  const opening=(p[33]+p[39]+2*p[43]+p[47]+p[53])/6
  const [height,width]=target
  // Kein Aufreißen einer geschlossenen Lippe. Sichtbare Textur begrenzt
  // die Vergrößerung. Die übrige Bewegung geht in Kiefer und Mundwinkel.
  const scale=limit((height-opening)/Math.max(1,opening),-1,Math.min(.46,5/Math.max(1,opening)))
  const change=height===0?-gain:scale*gain
  const lateral=gain*limit((width-f[1])*.34,-6,5)
  const jaw=gain*limit((height-opening)*.48,-9,7)
  return [p[0],p[1],lateral,change,jaw,opening]
 }

 function draw(data,t){
  if(clip.readyState<2||clip.seeking)return
  const frame=window.VideoFrame?new VideoFrame(clip):null
  try{
   if(frame)videoFrame=limit(Math.round(frame.timestamp/40000),0,lipProfile.length-1)
   // Bei Wiedergabe pro Videobild genau einen Lautzeitpunkt verwenden.
   if(frame&&session?.audio)t=frame.timestamp/1e6+Math.round((t-clip.currentTime)/clip.duration)*clip.duration
   const target=goal(data,t), gain=raw.checked||!target?0:+strength.value/100
   const [x,y,a,b]=skullTrack[videoFrame]
   const [mid,radius,dx,change,jaw,opening]=solve(videoFrame,target||[0,0],gain)
   if(!gain)out.drawImage(frame||clip,0,60,540,600,0,0,540,600)
   else{
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,frame||clip)
    gl.uniform4f(loc.skull,x,y,a,b)
    gl.uniform4f(loc.shape,mid,radius,dx,change)
    gl.uniform2fv(loc.edge,profiles[videoFrame])
    gl.uniform1f(loc.chin,jaw)
    gl.drawArrays(gl.TRIANGLES,0,3)
    out.drawImage(surface,0,0)
   }
   zoom.drawImage(screen,x-80,y-7,160,80,0,0,600,300)
   const limited=target&&gain&&target[0]>opening*(1+change)+1
   $('#liquidFrame').value='Bild '+videoFrame+' · '+(!gain?'Original':limited?'Öffnung begrenzt':'Verformt')
  }finally{frame?.close()}
 }
 function disabled(){
  $('#renderer option[value=liquid]').disabled=true
  $('#liquidError').hidden=false
  if(renderer.value==='liquid'){renderer.value='original';switchRenderer()}
 }
 function init(){
  try{setup()}catch(err){console.error(err);disabled();return}
  surface.addEventListener('webglcontextlost',disabled)
  for(const el of [strength,raw])el.oninput=()=>{
   $('#strengthValue').value=strength.value+' %'
   strength.disabled=raw.checked
   if(!session)drawAt(audio.currentTime)
  }
  $('#liquidP').onclick=()=>$('#inspect').click()
 }
 return {init,draw,solve,goal}
})()
