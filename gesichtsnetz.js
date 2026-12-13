// Ein gemeinsames Netz von der Stirn bis unter das Kinn. Lokale Einheit = Augenabstand / 140.
// Die beiden Kanten der Mundöffnung haben in jeder Aufnahme dieselben Knotennummern.
const skinRig=(()=>{
 const display=document.createElement('canvas')
 display.width=540;display.height=600
 const gl=display.getContext('webgl2',{alpha:false,antialias:false})
 const sheet=new Image()
 let ready=false
 const col=[-158,-128,-108,-90,-73,-56,-42,-34,-25,-17,-9,0,9,17,25,34,42,56,73,90,108,128,158]
 const mid=col.indexOf(0)
 const avg=(a,b,t)=>a+(b-a)*t
 const ramp=(x,a,b)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
 // Breite, Ober- und Unterkante aus den neun Fotos in gesichtsdaten.py.
 const forms=[
  [39,[29,29,28,29,29,29],[30,30,29,30,30,30]],
  [40,[25,25,25,25,26,26],[34,34,34,32,29,27]],
  [37,[25,25,25,26,28,30],[36,36,35,34,32,31]],
  [42,[23,22,22,23,25,27],[42,42,41,38,33,28]],
  [45,[23,22,22,23,26,28],[47,47,46,43,37,29]],
  [33,[32,31,32,33,33,33],[33,32,33,34,34,34]],
  [30,[32,32,33,34,35,35],[41,41,40,37,36,36]],
  [34,[27,27,27,29,31,31],[38,38,37,35,33,32]],
  [46,[21,20,20,20,20,20],[36,36,35,32,27,21]]
 ]
 function grid([w,hi,lo]){
  const points=[]
  col.forEach((c,j)=>{
   const k=Math.abs(j-mid), n=Math.min(5,k)
   const a=k>5?27:hi[n],b=k>5?38:lo[n]
   const ys=[-196,-164,-137,-116,-98,-85,-75,-64,-48,-32,-18,-8,2,9,
    (9+a)/2,a,(a+b)/2,b,b+9,b+18,75,91,105,124,145]
   ys.forEach((y,row)=>{
    const x=k>5?c:c*avg(1,w/42,ramp(y,2,20)*(1-ramp(y,54,86)))
    points[row*col.length+j]=[x,y]
   })
  })
  return points
 }
 const uv=forms.map(grid), count=uv[0].length
 const triangles=[]
 for(let i=col.length;i<count;i++)if(i%col.length){
  const k=i-col.length
  triangles.push(k-1,k,i,i,i-1,k-1)
 }
 // Breite und Öffnung ändern die Geometrie kontinuierlich. Texturwechsel werden
 // erst nach der Registrierung der beiden Lippenkanten interpoliert.
 function pair(t,stops){
  let j=0
  while(j<stops.length-2&&t>stops[j+1][0])j++
  const [a,i]=stops[j],[b,k]=stops[j+1]
  return [i,k,ramp(t,a,b)]
 }
 function blend(open,round,smile){
  const [a,b,u]=pair(open,[[0,0],[32,1],[50,2],[80,3],[100,4]])
  const [c,d,v]=pair(open,[[0,5],[26,6],[60,7]])
  const r=ramp(round,0,80)
  const grin=ramp(smile,2,7)*ramp(open,15,40)*(1-r)
  return [[a,(1-u)*(1-r)-grin*(1-u)],[b,u*(1-r)-grin*u],[c,(1-v)*r],[d,v*r],[8,grin]]
 }
 const stride=14, vertices=new Float32Array(count*stride)
 const land=(x,y,cx,cy,r)=>Math.max(0,1-((x-cx)**2+(y-cy)**2)/r**2)**2
 function solve(index,pose,active,mood,air,hinge,eye){
  const [tx,ty,ux,uy,depth]=skullTrack[index]
  const [open,width,round,smile,manual,,tilt]=pose
  const samples=blend(open,round,smile)
  // Projektion eines um die Querachse drehenden Unterkiefers. Abstand in die
  // Tiefe und Ansatz der Kiefergelenke sind Näherungen für diese Frontalaufnahme.
  const angle=active?Math.asin((open*.145+manual*.55+100-depth)/105)*hinge:0
  const project=(x,y)=>[tx+x*ux-y*uy,ty+x*uy+y*ux]
  const jaw=(x,y)=>Math.sin(angle)*Math.max(0,94-Math.abs(x)*.86)+(y+34)*(Math.cos(angle)-1)
  const joints=[project(-109,-34),project(109,-34),project(0,depth+jaw(0,depth)),project(0,0)]
  const lift=active?(mood===1?3:mood===-1?-1.5:0):0
  const w=width*.4
  const rounded=ramp(round,10,65)*ramp(open,28,78)
  const seal=1-ramp(open,0,26)
  for(let i=0;i<count;i++){
   const j=i%col.length,k=Math.abs(j-mid),row=Math.floor(i/col.length)
   let x=0,y=0
   for(let h=0;h<5;h++){
    const [f,weight]=samples[h],p=uv[f][i]
    x+=p[0]*weight;y+=p[1]*weight
    vertices[i*stride+4+h*2]=p[0]+160.5+320*(f%3)
    vertices[i*stride+5+h*2]=p[1]+200.5+352*Math.floor(f/3)
   }
   const side=Math.sign(x),ax=Math.abs(x)
   if(row>=13&&row<=19&&k<=5){
    const influence=ramp(y,2,19)*(1-ramp(y,53,75))
    x=avg(x,col[j]*w/42,influence)
    const outer=clamp(k/5)
    // Lippenvorschub und größere Öffnung bei O. Die Randknoten bleiben zusammen.
    const roundWeight=rounded*ramp(row,13,15)*(1-ramp(row,17,20))
    y+=roundWeight*(1-outer**2)*(5*ramp(row,15,17)-1)
    x*=1+roundWeight*(.05-.12*outer)
    x*=1-.09*seal*ramp(row,13,15)*(1-ramp(row,17,20))
    y+=influence*((tilt*side-smile*.58)*outer*outer*ramp(row,13,15)+manual*.26*ramp(row,17,19))
   }
   const reach=ramp(y,8,90)*(1-ramp(y,105,145))*(1-ramp(ax,95,145))
   const delta=jaw(x,y)*reach*ramp(row,17,21)
   const cheek=land(ax,y,66,8,62)*ramp(ax,34,60)
   const dx=side*air*4.6*cheek
   const dy=-(lift+air*1.7)*cheek-eye*mood*3*land(ax,y,67,-110,28)
    +eye*(mood===2?-2.4:mood===1?1.6:0)*land(ax,y,52,-76,19)
   // Das Video folgt dem Knochen. Die in den Fotos schon enthaltene Öffnung
   // nicht erneut addieren. Nase und Schläfen bleiben am aktuellen Videoframe.
   const [px,py]=project(x+dx,y+dy+delta)
   const [sx,sy]=project(x,y)
   vertices[i*stride]=px;vertices[i*stride+1]=py
   vertices[i*stride+2]=sx;vertices[i*stride+3]=sy
  }
  return {samples,joints,project}
 }

 let buffer,film,weights
 function setup(){
  const program=gl.createProgram()
  function compile(kind,source){
   const shader=gl.createShader(kind)
   gl.shaderSource(shader,'#version 300 es\n'+source)
   gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(program,shader)
  }
  compile(gl.VERTEX_SHADER,`
   layout(location=0) in vec2 pos;
   layout(location=1) in vec2 base;
   layout(location=2) in vec2 a;
   layout(location=3) in vec2 b;
   layout(location=4) in vec2 c;
   layout(location=5) in vec2 d;
   layout(location=6) in vec2 e;
   out vec2 video,uv[5],local;
   void main(){
    gl_Position=vec4(pos/vec2(270.,-300.)+vec2(-1.,1.),0.,1.);
    video=(base+vec2(0.,60.))/vec2(540.,960.);
    local=e-vec2(800.5,904.5);
    uv=vec2[5](a,b,c,d,e);
   }`)
  compile(gl.FRAGMENT_SHADER,`
   precision highp float;
   in vec2 video,uv[5],local;
   uniform sampler2D sourceFilm,faces;
   uniform float weight[5];
   out vec4 color;
   void main(){
    vec3 original=texture(sourceFilm,video).rgb;
    // Materialverteilung im selben Netz: Live-Aufnahme an Nase, Augen und Rand,
    // Sprachaufnahmen über beide Wangen bis zum Kinn.
    float x=abs(local.x), y=local.y;
    float bridge=1.-smoothstep(27.,62.,x);
    float skin=smoothstep(-37.+41.*bridge,8.+6.*bridge,y)*
      (1.-smoothstep(57.,97.,x+max(0.,y-43.)*.38))*
      (1.-smoothstep(61.,92.,y));
    vec3 voice=vec3(0.);
    if(skin>0.){
     for(int i=0;i<5;i++)if(weight[i]>0.)voice+=weight[i]*texture(faces,uv[i]/vec2(960.,1056.)).rgb;
    }
    color=vec4(mix(original,voice,skin),1.);
   }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  weights=gl.getUniformLocation(program,'weight[0]')
  buffer=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW)
  for(let i=0;i<7;i++){
   gl.enableVertexAttribArray(i)
   gl.vertexAttribPointer(i,2,gl.FLOAT,false,stride*4,i*8)
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(triangles),gl.STATIC_DRAW)
  function texture(unit,name){
   gl.activeTexture(gl.TEXTURE0+unit)
   const obj=gl.createTexture()
   gl.bindTexture(gl.TEXTURE_2D,obj)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
   gl.uniform1i(gl.getUniformLocation(program,name),unit)
   return obj
  }
  film=texture(0,'sourceFilm')
  texture(1,'faces')
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet)
  ready=true
 }
 function overlay(show,joints){
  const svg=$('#skeleton')
  svg.style.display=show?'block':'none'
  if(!show)return
  const xy=i=>vertices[i*stride].toFixed(1)+','+vertices[i*stride+1].toFixed(1)
  let path=''
  for(let i=0;i<count;i++){
   if(i%col.length)path+='M'+xy(i-1)+'L'+xy(i)
   if(i>=col.length){
    path+='M'+xy(i-col.length)+'L'+xy(i)
    if(i%col.length)path+='L'+xy(i-col.length-1)
   }
  }
  $('#skinLines').setAttribute('d',path)
  const [l,r,chin,nose]=joints
  $('#bones').setAttribute('d','M'+l+'L'+nose+'L'+r+'L'+chin+'Z')
  $('#joints').setAttribute('d',joints.map(p=>'M'+p+'h.01').join(''))
 }
 function paint(identity){
  if(clip.readyState<2||clip.seeking)return
  out.drawImage(clip,0,60,540,600,0,0,540,600)
  if(identity){
   overlay(false)
   const [x,y]=tracking[videoFrame]
   zoom.drawImage(screen,x-80,y-36,160,80,0,0,600,300)
   return
  }
  const active=$('#enabled').checked
  const {samples,joints,project}=solve(videoFrame,values,active,active?+$('#mood').value:0,
   active?puff*$('#pressure').value/100:0,$('#hinge').value/100,$('#eyes').value/100)
  if(ready){
   gl.activeTexture(gl.TEXTURE0)
   gl.bindTexture(gl.TEXTURE_2D,film)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,clip)
   gl.uniform1fv(weights,samples.map(p=>p[1]))
   gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices)
   gl.drawElements(gl.TRIANGLES,triangles.length,gl.UNSIGNED_SHORT,0)
   const [x,y,a,b]=skullTrack[videoFrame]
   // Nur das Rechteck innerhalb der Netzgrenze übernehmen.
   out.save()
   out.transform(a,b,-b,a,x,y)
   out.beginPath();out.rect(-153,-190,306,330);out.clip()
   out.resetTransform()
   out.drawImage(display,0,0)
   out.restore()
  }
  overlay($('#pins').checked,joints)
  const [cx,cy]=project(0,32)
  zoom.drawImage(screen,cx-80,cy-40,160,80,0,0,600,300)
 }
 function init(){
  const fallback=()=>{
   $('#renderer').querySelector('[value=skin]').disabled=true
   if($('#renderer').value==='skin')$('#renderer').value='legacy'
   $('#skinError').hidden=false
   switchRenderer()
  }
  if(!gl)return fallback()
  sheet.onload=()=>{
   try{setup()}catch(err){console.error(err);fallback();return}
   if(source)render()
  }
  sheet.onerror=fallback
  sheet.src=faceAtlas
  display.addEventListener('webglcontextlost',fallback)
 }
 // Symmetrischer Zeitfilter ist auch beim Rückwärtsspulen reproduzierbar.
 // Verschlusslaute behalten den Kontakt, Wangen und Kiefer reagieren träger.
 function smoothPose(cues,t,center){
  const ring=[-.08,-.04,.04,.08].map(dt=>poseAt(cues,Math.max(0,t+dt)))
  return center.map((v,i)=>{
   const [a,b,c,d]=ring.map(p=>p[i])
   if(i===0)return Math.min(v*1.6,(a+4*b+6*v+4*c+d)/16)
   return (2*a+4*b+5*v+4*c+2*d)/17
  })
 }
 return {init,paint,solve,vertices,triangles,stride,smoothPose}
})()
