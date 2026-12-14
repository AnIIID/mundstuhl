// Merkmale in Augenabstand / 140. Das Netz schätzt ausschließlich die nächste
// Bewegung. Der gewünschte Laut kommt unabhängig davon aus der Steuerspur.
const motionRig=(()=>{
 const {model:m,features:f,points,yaw}=motionData
 const picker=$('#predictor'), chart=$('#curve').getContext('2d')
 const norm=f.map(row=>row.map((v,j)=>(v-m.mean[j])/m.std[j]))
 const cache=new WeakMap()
 const costs=Uint8Array.from(atob(motionData.costs),c=>c.charCodeAt(0))
 const sq=x=>x*x
 function predict(b,mode){
  const current=f[b.i]
  if(mode==='hold')return current
  const x=norm[b.i].slice()
  for(let n=0;n<3;n++){
   const prev=b.prev||b
   for(let j=0;j<8;j++)x.push(norm[b.i][j]-norm[prev.i][j])
   b=prev
  }
  const linear=mode==='linear',delta=linear?new Array(8).fill(0):m.offset.slice()
  const matrix=linear?m.linear:m.out
  for(let i=0;i<matrix.length;i++){
   let v=x[i]
   if(!linear){
    v=m.bias[i]
    for(let a=0;a<m.arms[i].length;a++)v+=x[m.arms[i][a]]*m.weights[i][a]
    v=Math.tanh(v)
   }
   for(let j=0;j<8;j++)delta[j]+=v*matrix[i][j]
  }
  return delta.map((v,j)=>current[j]+v*m.std[j])
 }

 function targets(data,from,to){
  const raw=[]
  let cue=0
  for(let k=from-2;k<to+2;k++){
   const t=Math.max(0,k/25)
   while(data.cues[cue+1]?.[0]<=t)cue++
   const [open,width]=poseAt(data.cues,t,cue)
   const seal=open<3||data.bursts?.some(([at])=>t<=at&&at-t<.055)
   raw.push([seal?0:open*.215,width*.81])
  }
  return raw.slice(2,-2).map(([gap,w],i)=>{
   const smooth=j=>(raw[i][j]+3*raw[i+1][j]+6*raw[i+2][j]+3*raw[i+3][j]+raw[i+4][j])/14
   return [gap===0?0:.45*gap+.55*smooth(0),smooth(1)]
  })
 }

 function soundTargets(data,from,goal){
  const marked=!data.file||data.marked
  const sequence=goal.map(([gap,w],i)=>{
   const k=from+i
   const [open,width,chin,cheek]=data.sound[Math.min(k,data.sound.length-1)]
   const pause=marked?gap===0:data.cues[k]?.[1]==='X'
   // Lautmarken schützen kurze Verschlüsse. Der Pegel allein gibt keine
   // Lautklasse vor. Deshalb bei freien Aufnahmen nur Stille übernehmen.
   const height=marked ? .44*gap+.56*open : open
   return [pause?0:Math.max(1,height),marked ? .65*w+.35*width : width,chin,cheek]
  })
  // Vor und nach einem Kontakt müssen die Lippen den Weg zurücklegen.
  // Begrenze den Zielweg vor der Bildsuche, damit der Suchstrahl auch
  // die passenden Zwischenstellungen behält.
  for(let i=0;i<sequence.length;i++){
   if(sequence[i][0])continue
   for(const d of [-3,-2,-1,1,2,3]){
    const neighbor=sequence[i+d]
    if(neighbor)neighbor[0]=Math.min(neighbor[0],[0,3.3,8,13][Math.abs(d)])
   }
  }
  return sequence
 }

 function plan(data,from,to,mode){
  let goal=targets(data,from,to)
  const sound=mode==='sound'&&data.sound?.length
  if(sound)goal=soundTargets(data,from,goal)
  let beam=[]
  for(let k=0;k<goal.length;k++){
   const [gap,w,chin,cheek]=goal[k], head=yaw[(from+k)%f.length],best=[]
   for(const b of beam)b.pred=predict(b,mode)
   const close=goal[k+1]?.[0]===0?1:goal[k+2]?.[0]===0?2:0
   for(let i=0;i<f.length;i++){
    if(gap===0&&!seals.has(i))continue
    const a=f[i]
    const brake=close?(sound?sq(Math.max(0,a[0]-(close===1?3.5:8))/.85):sq(Math.max(0,a[0]-5*close)/2)):0
    const expression=sound&&gap?sq((a[4]-chin)/9)+sq((a[5]-cheek)/4):0
    const fit=sq((a[0]-gap)/3.3)+sq((a[1]-w)/8)+sq((yaw[i]-head)/6)+brake+expression
    if(best.length===12&&fit>=best[11].cost)continue
    let cost=beam.length?Infinity:fit,prev
    for(const b of beam){
     const g=b.pred, step=i-b.i
     // Eine echte Nachbarbewegung darf ein wenig vom Lautziel abweichen.
     const price=step===1?0:step===0?.68:step===-1?.82:step===2?.95:2.4
     const c=fit+b.cost+price
     if(c>=cost)continue
     const change=sq((a[0]-g[0])/5)+sq((a[1]-g[1])/7)+sq((a[2]-g[2])/4)+
      sq((a[3]-g[3])/4)+sq((a[4]-g[4])/5)+sq((a[5]-g[5])/2.5)+
      sq((a[6]-g[6])/5)+sq((a[7]-g[7])/6)
     // Schon vor dem Kontakt abbremsen. Im Original liegen 95 % aller
     // Änderungen der Lippenöffnung unter fünf normierten Pixeln pro Bild.
     const speed=a[0]-f[b.i][0]
     const accel=b.prev?speed-(f[b.i][0]-f[b.prev.i][0]):0
     const jump=Math.max(0,Math.abs(speed)-5)
     const photo=Math.max(0,costs[b.i*f.length+i]/6-8)
     const score=c+.52*change+sq(jump/(sound?1:1.6))+sq(accel/(sound?5:7))+sq(photo/(sound?5:9))
     if(score<cost){cost=score;prev=b}
    }
    if(best.length===12&&cost>=best[11].cost)continue
    best.push({cost,prev,i})
    best.sort((a,b)=>a.cost-b.cost)
    if(best.length>12)best.pop()
   }
   const min=best[0].cost
   for(const b of best)b.cost-=min
   beam=best
  }
  const path=[]
  for(let b=beam[0];b;b=b.prev)path.push(b.i)
  return {path:path.reverse(),goal,from}
 }

 // Lange Aufnahmen blockweise mit Vor- und Nachlauf rechnen, auch nach einem Sprung.
 function lookup(data,k,n,mode){
  let bank=cache.get(data.cues)
  if(!bank){bank=new Map();cache.set(data.cues,bank)}
  const start=Math.floor(k/300)*300,key=[mode,start,n].join('/')
  if(!bank.has(key))bank.set(key,plan(data,Math.max(0,start-16),Math.min(n,start+316),mode))
  return bank.get(key)
 }

 const surface=document.createElement('canvas'), sheet=new Image()
 surface.width=540;surface.height=600
 const gl=surface.getContext('webgl2',{alpha:false,antialias:false})
 let ready=false,film,base,donor,move,drift
 function setup(){
  const program=gl.createProgram()
  function shader(type,code){
   const obj=gl.createShader(type)
   gl.shaderSource(obj,'#version 300 es\n'+code)
   gl.compileShader(obj)
   if(!gl.getShaderParameter(obj,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(obj))
   gl.attachShader(program,obj)
  }
  shader(gl.VERTEX_SHADER,`
   void main(){
    gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
   }`)
  shader(gl.FRAGMENT_SHADER,`
   precision highp float;
   uniform sampler2D frames,faces;
   uniform vec4 base,move;
   uniform vec2 donor,drift;
   out vec4 color;
   void main(){
    vec2 pix=vec2(gl_FragCoord.x,600.-gl_FragCoord.y);
    vec2 axis=base.zw,down=vec2(-axis.y,axis.x);
    vec2 p=pix-base.xy-.5;
    vec2 q=vec2(dot(p,axis),dot(p,down))/dot(axis,axis);
    float x=abs(q.x),y=q.y;
    // Das Kinn der laufenden Aufnahme folgt der gemessenen Kieferhöhe.
    // Den Versatz über Hals und Wangen auslaufen lassen, die Nase bleibt fest.
    float jaw=smoothstep(12.,86.,y)*(1.-smoothstep(111.,180.,y))*(1.-smoothstep(47.,128.,x));
    float cheek=smoothstep(28.,62.,x)*(1.-smoothstep(65.,108.,x))*
      smoothstep(-46.,-7.,y)*(1.-smoothstep(5.,68.,y));
    float shift=move.x*jaw+move.y*cheek;
    vec3 live=texture(frames,(pix+vec2(0.,60.)-shift*down)/vec2(540.,960.)).rgb;
    float start=mix(4.,-33.,smoothstep(24.,63.,x));
    float skin=smoothstep(start,start+12.+22.*smoothstep(24.,63.,x),y)*
      (1.-smoothstep(54.,92.,x+max(0.,y-46.)*.52))*(1.-smoothstep(66.,95.,y));
    if(skin>0.){
     q-=drift*smoothstep(3.,20.,y)*(1.-smoothstep(42.,78.,y))*(1.-smoothstep(39.,79.,x));
     q.y-=move.z*smoothstep(52.,100.,y);
     q.x-=move.w*smoothstep(2.,28.,y)*(1.-smoothstep(43.,93.,y));
     vec3 face=texture(faces,(donor+vec2(112.5,36.5)+q)/vec2(3584.,3200.)).rgb;
     live=mix(live,face,skin);
    }
    color=vec4(live,1.);
   }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  base=gl.getUniformLocation(program,'base')
  donor=gl.getUniformLocation(program,'donor')
  move=gl.getUniformLocation(program,'move')
  drift=gl.getUniformLocation(program,'drift')
  for(const [unit,name] of ['frames','faces'].entries()){
   gl.activeTexture(gl.TEXTURE0+unit)
   const texture=gl.createTexture()
   if(!unit)film=texture
   gl.bindTexture(gl.TEXTURE_2D,texture)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
   gl.uniform1i(gl.getUniformLocation(program,name),unit)
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sheet)
  ready=true
 }

 function graph(g,k,n,wanted,result){
  g.clearRect(0,0,600,90)
  for(const [line,color] of [[wanted,'#f4bb72'],[result,'#c5ed97']]){
   g.strokeStyle=color;g.lineWidth=2.6;g.beginPath()
   for(let i=Math.max(0,k-25);i<=Math.min(n-1,k+25);i++)
    g.lineTo(300+(i-k)*12,81-line(i)*2.65)
   g.stroke()
  }
  g.fillStyle='#fff';g.fillRect(299,0,2,90)
 }

 function draw(data,t){
  $('#driver').textContent=picker.value==='sound'?
   (data?.sound?.length?(data.file&&!data.marked?'Tonnetz · Spektrum und Sprechpausen':'Tonnetz · Spektrum und Lautmarken'):
    'Ohne Audiodatei läuft das bisherige Bewegungsnetz.') :
   (data?.file&&!data.marked?'Öffnung nach Lautstärke':'Bewegung nach Lautzeiten')
  if(clip.readyState<2||clip.seeking)return
  if(!ready||!data?.cues?.length){
   chart.clearRect(0,0,600,90)
   $('#sourceFrame').value=ready?'Warte auf Sprache':'Lade Bilder …'
   present(true)
   return
  }
  const n=Math.max(1,Math.ceil((track&&Number.isFinite(audio.duration)?audio.duration:data.cues.at(-1)[0]+1)*25))
  const tick=Math.max(0,Math.min(n-1,Math.floor(t*25+.0001)))
  const result=lookup(data,tick,n,picker.value)
  const k=tick-result.from,path=result.path,i=path[k],j=videoFrame
  const a=f[i],b=f[j]
  const mean=h=>[1,2,4,2,1].reduce((s,w,l)=>s+w*f[path[Math.max(0,Math.min(k+l-2,path.length-1))]][h],0)/10
  const chin=mean(4),dx=(yaw[j]-yaw[i])*.16
  const [x,y,u,v]=skullTrack[j]
  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D,film)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,clip)
  gl.uniform4f(base,x,y,u,v)
  gl.uniform2f(donor,(i%16)*224,Math.floor(i/16)*160)
  gl.uniform4f(move,chin-b[4],mean(5)-b[5],chin-a[4],dx)
  // Registriere seitliches Wandern und Höhenversatz der Mundwinkel.
  // Nur eine Fototextur pro Zeitpunkt, keine Überblendung der Zahnkanten.
  if(picker.value==='sound'&&data.sound?.length){
   const center=(id,d)=>(points[id][0][d]+points[id][1][d])/2
   const offset=d=>[1,2,4,2,1].reduce((s,w,l)=>{
    const id=path[Math.max(0,Math.min(k+l-2,path.length-1))]
    return s+w*(center(id,d)-center(i,d))
   },0)/10
   gl.uniform2f(drift,offset(0),offset(1))
  }else gl.uniform2f(drift,0,0)
  gl.drawArrays(gl.TRIANGLES,0,3)
  out.drawImage(surface,0,0)
  zoom.drawImage(screen,x-80,y-7,160,80,0,0,600,300)
  if($('#vectors').checked){
   out.save()
   out.transform(u,v,-v,u,x,y)
   for(let r=0;r<points[j].length;r++){
    const [sx,sy]=points[j][r],[tx,ty]=points[i][r]
    out.strokeStyle='#ffbb6e';out.lineWidth=1.6
    out.beginPath();out.moveTo(sx,sy);out.lineTo(tx,ty);out.stroke()
    out.fillStyle='#c5ed97';out.beginPath();out.arc(tx,ty,2.5,0,7);out.fill()
   }
   out.restore()
  }
  graph(chart,k,result.path.length,i=>result.goal[i][0],i=>f[result.path[i]][0])
  $('#sourceFrame').value='Quelle '+i+' · '+a[0].toFixed(1).replace('.',',')+' px'
 }

 function init(){
  const fail=()=>{
   $('#renderer option[value=motion]').disabled=true
   $('#motionError').hidden=false
   if(renderer.value==='motion'){
    renderer.value=$('#skinError').hidden?'skin':'legacy'
    switchRenderer()
   }
  }
  if(!gl)return fail()
  sheet.onload=()=>{
   try{setup()}catch(e){console.error(e);fail();return}
   if(renderer.value==='motion'&&!session)drawAt(audio.currentTime)
  }
  sheet.onerror=fail
  sheet.src=motionData.texture
  surface.addEventListener('webglcontextlost',fail)
  picker.onchange=$('#vectors').onchange=()=>{if(!session)drawAt(audio.currentTime)}
 }
 return {init,draw,graph,plan,predict,lookup,targets,soundTargets}
})()
