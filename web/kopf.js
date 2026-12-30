// Vier oder acht gedämpfte Biegemoden. Die Antwort auf jede Bewegung des Ansatzes
// klingt in einer Sekunde ab. Diskrete Sprungantwort statt Zustand pro Frame.
function hairMotion(t,pose,air,fine=false){
 const dt=.04,history=[]
 for(let i=0;i<=25;i++){
  const p=pose(Math.max(0,t-i*dt)),{dx,dy}=torsoPose(p)
  // Kleine Winkel um das Halsgelenk. Der Brustkorb verschiebt beide Seiten.
  history.push([dx+104*p.yaw+455*p.roll,dy+104*p.pitch,p.roll,p.yaw,p.pitch])
 }
 // Unregelmäßige Böen, mit Laufzeit von der beleuchteten zur dunklen Seite.
 function breeze(time){
  const n=Math.floor(time),f=time-n
  const noise=i=>Math.sin(72.19*i+2.17)*Math.cos(5.31*i+.4)
  return noise(n)+(noise(n+1)-noise(n))*f*f*(3-2*f)
 }
 // Längere Spitzen am Nacken und kurze Schläfenhaare reagieren zeitversetzt.
 const rates=fine?[10,9,13,17,6.1,6.8,14,12]:[8.6,7.3,12,16]
 return rates.map((rate,k)=>{
  const side=[-1,1,-1,0,-1,1,-1,1][k],scale=[1,1,.65,.38,.94,.94,.59,.56][k]
  let x=0,y=0,z=0
  for(let i=1;i<history.length;i++){
   const a=history[i],b=history[i-1],s=rate*dt*(i-.5)
   const w=Math.exp(-.68*s)*(Math.cos(.73*s)+.93*Math.sin(.73*s))
   x+=w*(a[0]-b[0])
   y+=w*(a[1]-b[1]+side*218*(a[2]-b[2]))
   z+=w*(316*(a[4]-b[4])-side*218*(a[3]-b[3]))
  }
  const time=t-.17*side
  const wind=air?5*breeze(time*1.35)+1.4*breeze(time*3.1+k*.16):0
  // Unter Schwerkraft hängen lange Strähnen bei gehaltenem Schiefstand
  // wieder mehr nach unten. Den Ausschlag an den Ohren begrenzen.
  const cap=(fine?7.2:12)*scale
  return {x:cap*Math.tanh((1.28*x+136*scale*history[0][2]+wind)/12),
   y:scale*5*Math.tanh((.68*y-.26*wind)/5),z:scale*7*Math.tanh((z+.5*wind)/7)}
 })
}

// Lose Härchen vor der Kontur. Jede Kurve ist am Kopfnetz verwurzelt.
// Die Tangenten der Segmente drehen sich, ihre räumliche Länge bleibt fest.
function makeFlyaways(gl,fine=false,fig=null){
 // Kubische Leitkurven, von der Wurzel zur Spitze, in Porträtpixeln.
 const guides=[
  [0,349,224,297,267,255,339,249,401],
  [0,352,249,272,310,302,395,257,452],
  [0,383,165,325,159,260,235,284,286],
  [0,349,276,299,364,228,396,303,490],
  [0,364,209,279,307,244,227,290,206],
  [1,738,214,770,279,840,258,852,372],
  [1,759,276,860,342,871,431,827,473],
  [1,729,198,791,192,761,318,866,337],
  [1,757,287,858,369,820,390,846,492],
  [1,771,330,862,388,810,537,828,551],
  [2,488,153,424,202,450,295,400,364],
  [2,464,187,411,249,429,266,387,349],
  [3,536,106,492,41,401,87,391,166],
  [3,613,124,645,43,703,106,733,137]
 ]
 // Kurze Gegenbögen am Ohr, auslaufende Nackenlocken und feine
 // Deckhaare. Erste Punkte auf der Haarseite, nie auf der Ohrmuschel.
 // Eigene Leitkurven im Rigraum, die Länge im Maßstab des Porträts.
 const scale=fig?.k||1
 if(fig)guides.splice(0,Infinity,...figureGuides(fig))
 else if(fine)guides.push(
  [4,304,432,286,479,344,490,318,533],
  [4,323,485,350,527,308,534,354,560],
  [4,365,520,332,540,393,543,345,579],
  [4,302,380,268,446,312,442,307,498],
  [4,376,507,392,536,354,544,378,566],
  [5,765,502,826,523,762,551,789,582],
  [5,817,430,832,468,782,500,827,544],
  [5,814,391,857,461,764,526,805,559],
  [5,745,508,770,529,742,541,730,563],
  [5,808,468,786,520,831,509,799,571],
  [6,389,200,336,216,361,272,279,309],
  [6,343,280,280,330,359,339,314,391],
  [6,376,286,395,324,317,338,369,394],
  [7,712,239,786,315,750,361,803,402],
  [7,724,194,769,307,846,299,840,364],
  [7,707,254,765,316,723,337,756,379],
  [2,505,175,429,183,455,317,393,360],
  [2,548,159,457,147,447,238,445,269],
  [3,602,135,557,32,494,132,456,92],
  [3,624,125,663,56,692,155,739,142])
 let seed=127
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const segments=fine?32:20,strands=[]
 for(const [i,[mode,x,y,a,b,c,d,e,f]] of guides.entries()){
  const count=fine?3+i%4:3
  for(let j=0;j<count;j++){
   const offset=fine?(rnd()-.5)*17:(j-1)*7,steps=[]
   const rootX=x+(fine?rnd()*9-4.5:0),rootY=y+(fine?rnd()*10-5:0)
   const length=fine?(j===0?1:.64+.38*rnd()):1-.09*((j+i)%3)
   const phase=rnd()*6.28,turn=5+9*rnd(),wave=fine?1.6+rnd()*3.8:0
   let px=rootX,py=rootY,pz=0
   for(let n=1;n<=segments;n++){
    const t=n/segments*length,u=1-t
    const bez=(p,q,r,s)=>u*u*u*p+3*u*t*(u*q+t*r)+t*t*t*s
    const nx=bez(rootX,a+offset,c-offset,e+offset*(1+Math.cos(i+j)))+wave*t*Math.sin(phase+t*turn)
    const ny=bez(rootY,b-offset,d+offset,f+offset*1.6)+wave*t*Math.cos(phase+t*turn)
    const nz=bez(0,20+offset,4,22-offset)
    steps.push([nx-px,ny-py,nz-pz])
    px=nx;py=ny;pz=nz
   }
   const lit=[0,4,6].includes(mode)
   if(fine)strands.push({mode,x:rootX,y:rootY,steps,flex:.58+.78*rnd(),
    light:(.21+.53*rnd())*(lit?1:.60),tone:(lit?.69:.05)+rnd()*.28,
    radius:.64+.51*rnd(),phase})
   else strands.push({mode,x,y,steps,flex:(.8+.28*j)*(i%2?.78:1),light:[.27,.85,.39][j]*(mode===1?.54:1)})
  }
 }
 const vao=gl.createVertexArray(),buffer=gl.createBuffer()
 const data=new Float32Array(strands.length*(segments+1)*2*6)
 gl.bindVertexArray(vao)
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 for(let i=0;i<3;i++){
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,2,gl.FLOAT,false,24,i*8)
 }
 const indices=[]
 for(let i=0;i<strands.length;i++)for(let j=0;j<segments;j++){
  const k=2*(i*(segments+1)+j)
  indices.push(k,k+1,k+2,k+1,k+3,k+2)
 }
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW)
 gl.bindVertexArray(null)
 return (p,anchor,previous)=>{
  let k=0
  for(const s of strands){
   let [x,y]=anchor([s.x,s.y])
   const drift=p.hair[s.mode]??p.hair[s.mode%2]
   // Freie Spitzen weichen weiter aus als das kompakte Deckhaar.
   const bend=s.flex*(s.mode===3?-.021*drift.y-.017*drift.x:.014*drift.x)
   const twist=s.flex*.014*drift.z
   for(let n=0;n<=segments;n++){
    const t=n/segments
    const [dx,dy,dz]=s.steps[Math.max(0,n-1)].map(d=>d*scale)
    // Der Ansatz folgt dem Netz. Entlang der Faser wird die
    // langsamere Biegung der Spitzen zunehmend wirksam.
    const tip=fine&&s.mode<2?(p.hair[4+s.mode]??drift):drift
    const arc=fine?t*(.58+.42*t)*(1+.17*Math.sin(s.phase+5*t)):t
    const delay=fine?.014*s.flex*t*t*(tip.x-drift.x):0
    const a=p.roll-arc*bend-delay,b=p.pitch+arc*twist
    const u=dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw)
    const v=dy*Math.cos(b)+(dz*Math.cos(p.yaw)-dx*Math.sin(p.yaw))*Math.sin(b)
    const tx=u*Math.cos(a)-v*Math.sin(a),ty=u*Math.sin(a)+v*Math.cos(a)
    if(n){x+=tx;y+=ty}
    // Unter einem Pixel die Deckung verringern, nicht das Dreiecksband
    // weiter verengen. Sonst zerfällt die Spitze in flackernde Punkte.
    const radius=fine?1.32+.54*s.radius-.22*t:1.34-.55*t
    const coverage=fine?s.radius*(1-.48*t)*(.84+.16*Math.cos(12*t+s.phase))/radius:1
    const r=radius/Math.max(.01,Math.hypot(tx,ty))
    for(let side=-1;side<=1;side+=2){
     data[k++]=(x-side*ty*r)/1122
     data[k++]=(y+side*tx*r)/1402
     data[k++]=side
     data[k++]=s.light*(1-t*t)*coverage
     data[k++]=fine?s.tone:s.mode===1?0:s.mode===0?1:.6
     data[k++]=-2
    }
   }
  }
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
  gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
  gl.disable(gl.BLEND)
  gl.bindVertexArray(null)
  gl.bindBuffer(gl.ARRAY_BUFFER,previous)
 }
}

// Arbeitsraum des Ghouls in Porträtpixeln. Drehungen in Radiant.
// Die Tiefen sind ein Relief für kleine Drehungen vor einer festen Kamera.
async function createHead(canvas,overlay){
 const gl=canvas.getContext('webgl2',{alpha:false,preserveDrawingBuffer:true})
 if(!gl)throw Error('WebGL 2 ist nicht verfügbar.')
 const pen=overlay.getContext('2d')
 const program=gl.createProgram()
 function attach(type,body){
  const shader=gl.createShader(type)
  gl.shaderSource(shader,'#version 300 es\n'+body)
  gl.compileShader(shader)
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
  gl.attachShader(program,shader)
 }
 attach(gl.VERTEX_SHADER,`
 layout(location=0) in vec2 target;
 layout(location=1) in vec2 skin;
 layout(location=2) in vec2 inside;
 layout(location=3) in vec2 relief;
 layout(location=4) in vec2 rigOffset;
 layout(location=5) in vec4 tissue;
 out float localX;
 out vec2 deformation;
 out float mobility;
 out vec2 bodyOffset;
 out vec2 surface;
 out vec2 uv,oral;
 flat out float regionId;
 void main(){
  gl_Position=vec4((target-0.5)*vec2(2.,-2.),-relief.x/1024.,1.);
  surface=relief;
  bodyOffset=rigOffset;
  localX=tissue.w;
  mobility=tissue.x;
  deformation=tissue.yz;
  uv=skin;
  oral=inside;
  regionId=inside.y;
 }`)
 attach(gl.FRAGMENT_SHADER,`
 precision highp float;
 in vec2 uv,oral,surface,bodyOffset;
 flat in float regionId;
 in float mobility,localX;
 uniform float jawSide;
 uniform bool fixedTeeth;
 uniform mat3 upperRow,lowerRow;
 in vec2 deformation;
 uniform bool inspect,showStrain,showBinding;
 uniform sampler2D face;
 uniform float gap;
 uniform float purse;
 uniform sampler2D bodyPlate,fringe;
 uniform vec4 photoPose;
 uniform vec2 gaze;
 uniform vec3 forehead;
 uniform vec2 apertureDelta;
 uniform vec4 eyeLeft,eyeRight,lids;
 uniform float chinDelta;
 uniform vec2 neckMotion;
 uniform vec4 shoulderL,shoulderR;
 uniform bool leather,overall;
 uniform vec4 chest;
 uniform int plateCount;
 uniform bool nora,vault,ghoulEyes;
 // Figuren mit eigenen Ebenen. placed: Versatz und Maßstab vom Rig ins Bild.
 uniform bool layered,bodyFront;
 // Größe der Iris, ihr Radius im Foto und die Zeichnung im Augenweiß.
 uniform vec3 globeShape;
 // Abstand der Iris zur Augenmitte je Seite, Höhe der Lidfalte.
 uniform vec3 lidShape;
 // Glatte Hautstelle für die Lidporen, Anteil des Unterlids am Farbton.
 uniform vec3 lidPores;
 uniform vec3 placed,strandDark,strandLight,enamelTint;
 uniform vec4 irisAt,dental;
 uniform vec2 hems;
 uniform float upperShift;
 // Augen und Lippen des Vault Boy im gemeinsamen Rig ausrichten.
 // Am Metallrahmen bleibt die Abbildung unverändert.
 const vec2 vaultSize=vec2(1199.,1312.);
 vec2 vaultUV(vec2 coord){
  vec2 p=coord*vec2(1122.,1402.);
  // Über dem Scheitel Platz zum Nicken lassen. Augen und Mund bleiben
  // an denselben Rig-Punkten. Nur die Kopfebene wird umgerechnet.
  p.y-=28.+28.*(1.-smoothstep(55.,350.,p.y));
  p.x-=.145*(p.x-561.)*(1.-smoothstep(100.,235.,abs(p.x-561.)));
  return p/vec2(1122.,1402.);
 }
 vec4 portraitSample(sampler2D source,vec2 coord){
  const vec2 size=vec2(1122.,1402.);
  if(layered)return texture(source,(coord*size*placed.z+placed.xy)/size);
  return texture(source,vault?vaultUV(coord):coord);
 }
 // Der rote Kanal enthält die Kontur. Nur im grünen Randstreifen der
 // Haare zwischen warmen Strähnen und dunklem Hintergrund trennen.
 float vaultAlpha(vec2 coord,vec3 rgb){
  vec2 m=texture(fringe,coord).rg;
  float gold=smoothstep(.04,.18,rgb.r-rgb.b)*smoothstep(.17,.37,rgb.r);
  float y=coord.y*vaultSize.y;
  float hair=m.g*smoothstep(35.,44.,y)*(1.-smoothstep(350.,364.,y));
  return mix(m.r,gold,hair);
 }
 vec3 vaultBase(vec2 pixel,vec2 size){
  vec2 p=pixel/size*vaultSize;
  float d=abs(p.x-598.);
  // Atmung und Schulterversatz innerhalb des Anzugs auslaufen lassen.
  float seam=575.+.45*d+65.*smoothstep(165.,215.,d);
  float carry=smoothstep(seam,seam+84.,p.y)*(1.-smoothstep(1190.,1270.,p.y));
  p-=carry*bodyOffset/size*vaultSize;
  vec3 original=texture(bodyPlate,p/vaultSize).rgb;
  if(p.y<36.||p.y>654.||d>300.)return original;
  // Die verdeckte Kulisse aus den freien Streifen neben Haar und Ohr
  // fortsetzen. Sie bleibt im Bildraum, auch wenn sich der Kopf dreht.
  float span=296.-54.*smoothstep(320.,360.,p.y)-60.*smoothstep(492.,528.,p.y);
  if(d>=span)return original;
  float inset=span-d;
  vec2 bg=vec2(598.+(p.x<598.?-1.:1.)*(span+.23*inset),p.y);
  vec3 wall=texture(bodyPlate,bg/vaultSize).rgb;
  if(d<120.){
   vec2 other=vec2(1196.-bg.x,bg.y);
   wall=mix(texture(bodyPlate,other/vaultSize).rgb,wall,.5+.5*smoothstep(0.,120.,d));
  }
  if(p.y<440.)return wall;
  // Den Hals zwischen den Ohren aus der Haut unter dem Kinn fortsetzen.
  // Nur der obere Ansatz folgt dem Halsglied, nie die Wand oder der Rahmen.
  vec2 q=p-(1.-smoothstep(484.,637.,p.y))*neckMotion;
  float x=q.x-598.;
  float edge=158.-.045*max(0.,565.-q.y);
  float neck=(1.-smoothstep(edge-2.,edge+2.,abs(x)))*smoothstep(440.,483.,p.y);
  float hidden=max(0.,645.-.0021*x*x-q.y);
  // Unter dem Kinn keine einzelne Pixelreihe über den Hals strecken.
  q.x-=sign(x)*min(15.,hidden*.42)*smoothstep(95.,155.,abs(x));
  q.y+=hidden*1.55;
  vec3 skin=texture(bodyPlate,q/vaultSize).rgb*(1.-.33*smoothstep(0.,55.,hidden));
  float base=smoothstep(605.,631.,p.y)*smoothstep(115.,152.,d);
  return mix(mix(wall,skin,neck),original,base);
 }
 out vec4 color;

 // Stärkste Längenänderung am Knoten, zwischen den Knoten interpoliert.
 // Das Grün kennzeichnet die starre Bindung, auch ohne Bewegung.
 vec3 strainMap(vec3 rgb){
  if(showBinding){
   vec3 tint=mix(vec3(.18,.5,1.),vec3(.24,.91,.45),smoothstep(.0,.45,deformation.y));
   tint=mix(tint,vec3(1.,.55,.12),smoothstep(.55,1.,deformation.y));
   if(abs(deformation.x)>.20)tint=vec3(1.,.08,.04);
   return mix(rgb,tint,.58*smoothstep(-.04,.04,surface.y));
  }
  if(!showStrain)return rgb;
  float change=deformation.x;
  vec3 heat=change<0.?vec3(.18,.65,1.):vec3(1.,.32,.08);
  float strength=smoothstep(.005,.20,abs(change));
  vec3 mapped=mix(rgb,heat,.83*sqrt(strength));
  return mix(mapped,vec3(.47,.98,.59),.46*smoothstep(.25,.95,deformation.y));
 }

 // Nur für das eingebaute Porträt. Die Abtastorte im Foto sind fest,
 // auch wenn im Rig Öffnung, Größe oder Sitz der Augen geändert werden.
 vec3 ghoulEye(vec2 size,bool left,vec2 xy,vec2 local,float z){
  vec2 source=left?irisAt.xy:irisAt.zw;
  local/=globeShape.x;
  float r=length(local);
  // Das Original enthält am Oberlid bereits einen Schlagschatten und
  // im Zentrum Glanzlichter. Nur den freien unteren Irisring verwenden.
  vec2 radial=local/max(.001,r);
  vec2 ring=vec2(radial.x,abs(radial.y))*clamp(globeShape.y*r,5.8,14.);
  ring.y=max(ring.y,1.8);
  vec3 iris=portraitSample(face,(source+ring)/size).rgb;
  vec2 tangent=normalize(vec2(-ring.y,ring.x))*1.45;
  vec3 mean=.5*(portraitSample(face,(source+ring+tangent)/size).rgb+
                portraitSample(face,(source+ring-tangent)/size).rgb);
  iris+=clamp(.85*(iris-mean),vec3(-.055),vec3(.055));
  iris*=.84+.16*smoothstep(-.32,.16,local.y);
  iris*=1.-.29*smoothstep(.278,.352,r);
  iris=mix(vec3(.073,.037,.019),iris,smoothstep(.093,.131,r));

  // Das Weiß aus den seitlichen Bereichen des Fotos fortsetzen. Keine
  // ortsfeste Kopie der Iris im frei werdenden Teil des Auges stehen lassen.
  // Grundton aus beiden Augenwinkeln. Die feine Zeichnung läuft auf
  // der Kugel in Originalgröße mit, damit Flecken nicht zu Streifen werden.
  vec3 a=portraitSample(face,(source+vec2(-20.,6.))/size).rgb;
  vec3 b=portraitSample(face,(source+vec2(19.,6.))/size).rgb;
  vec2 tile=abs(mod(42.*local,vec2(18.,16.))-vec2(9.,8.));
  vec3 grain=portraitSample(face,(source+vec2(17.,1.)+tile)/size).rgb;
  vec3 white=mix(a,b,smoothstep(-.57,.57,xy.x));
  white+=clamp(grain-b,vec3(-.12),vec3(.12))*globeShape.z;
  white*=.54+.49*z-.22*smoothstep(.19,.42,xy.y);
  float edge=smoothstep(.338,.387,r);
  vec3 globe=mix(iris,white,edge);
  // Ein Reflex auf der Hornhaut. Seine Bewegung folgt dem Blick
  // schwächer als die Pupille, das Lid verdeckt beides gemeinsam.
  vec2 light=(xy-.64*sin(gaze))*42.-vec2(3.35,-2.45);
  vec2 glint=light/vec2(1.67,1.13);
  globe+=vec3(1.,.96,.87)*exp(-dot(glint,glint));
  return globe;
 }
 // Orthographischer Strahl auf die vordere Hälfte einer Kugel in der
 // Augenhöhle. Die inverse Rotation liefert die Stelle auf der Iris.
 // Lidhaut, Augenwinkel und Schatten bleiben am Schädel.
 vec3 eyeball(vec2 q,vec2 size,vec2 center,vec2 scale,vec3 original,bool left){
  float radius=scale.x*1.08;
  vec2 origin=center+vec2(left?lidShape.x:lidShape.y,-.19*scale.y);
  vec2 xy=(q-origin)/radius;
  float z=sqrt(max(0.,1.-dot(xy,xy)));
  vec2 s=sin(gaze),c=cos(gaze);
  float d=xy.y*s.y+z*c.y;
  vec3 local=vec3(xy.x*c.x-d*s.x,xy.y*c.y-z*s.y,xy.x*s.x+d*c.x);
  if(ghoulEyes){
   vec3 globe=ghoulEye(size,left,xy,local.xy,z);
   float corner=smoothstep(.445,.77,abs(xy.x))*smoothstep(.355,.445,length(local.xy)/globeShape.x);
   return mix(globe,original,corner);
  }
  float r=length(local.xy);
  // Die Fotovorlage zeigt nur einen Ausschnitt der Iris. Den verdeckten
  // Rand radial aus dem sichtbaren Ring ergänzen, ohne Lidtextur mitzudrehen.
  vec2 texel=local.xy*radius;
  float hidden=1.-smoothstep(-.74,-.45,texel.y/scale.y);
  vec3 iris=portraitSample(face,(origin+texel)/size).rgb;
  vec2 mirror=vec2(texel.x,min(abs(texel.y),1.04*scale.y));
  iris=mix(iris,.72*portraitSample(face,(origin+mirror)/size).rgb,hidden);
  float border=length(xy);
  vec2 samplePoint=vec2(.08*xy.x*scale.x,.13*scale.y+.23*(q.y-center.y));
  vec2 offset=vec2(.53*scale.x,0.);
  vec3 one=portraitSample(face,(center+samplePoint-offset)/size).rgb;
  vec3 two=portraitSample(face,(center+samplePoint+offset)/size).rgb;
  vec3 white=mix(one,two,smoothstep(-.42,.42,xy.x));
  white=mix(white*(.71+.28*z),original,smoothstep(.35,.47,border));
  float irisMask=1.-smoothstep(.335,.39,r);
  vec3 globe=mix(white,iris*(.93+.18*z),irisMask);
  // Kleiner ortsfester Reflex der Lichtquelle auf der Hornhaut.
  vec2 light=(xy-vec2(.085,-.075))*vec2(17.,22.);
  globe+=vec3(.18,.16,.12)*exp(-dot(light,light));
  return globe;
 }
 // Lidhaut über der Hornhaut: Farbton breit gemittelt aus der Umgebung
 // des Auges, Poren unverzerrt aus einer glatten Stelle des Porträts.
 vec3 lidSkin(vec2 p,vec2 center,vec2 scale,float rest,float bottom,float lid,float t,float arch,vec2 size){
  vec3 tone=vec3(0.);
  for(int i=-4;i<=4;i++){
   float x=.62*p.x+.11*float(i);
   vec2 fold=vec2(x,rest-lidShape.z*(.55+.12*float(i&1)));
   vec2 bag=vec2(x,bottom+.62+.16*float(i&1));
   tone+=mix(portraitSample(face,(center+fold*scale)/size).rgb,
    portraitSample(face,(center+bag*scale)/size).rgb,lidPores.z);
  }
  tone/=9.;
  // Die Poren wandern mit der Lidkante.
  vec2 at=lidPores.xy+vec2(p.x,p.y-lid)*scale*placed.z;
  vec3 mean=vec3(0.);
  for(int i=0;i<8;i++){
   float a=.7854*float(i);
   mean+=texture(face,(at+7.*vec2(cos(a),sin(a)))/size).rgb;
  }
  vec3 pores=clamp(texture(face,at/size).rgb-.125*mean,vec3(-.04),vec3(.04));
  float dome=sqrt(arch)*sin(3.1416*clamp(.12+.72*t,0.,1.));
  return (tone+pores*(tone.g/.42))*(.78+.30*dome);
 }
 vec4 skinAt(vec2 size){
  vec2 at=layered?(uv*size-placed.xy)/placed.z/size:uv;
  vec4 original=portraitSample(face,at);
  vec2 q=at*size;
  float fy=q.y-upperShift;
  // Falten an der vorhandenen Textur vertiefen. Die lokale Helligkeit
  // entscheidet, wo Licht auf den Wulst und Schatten in die Furche fällt.
  if(fy>214.&&fy<380.&&abs(q.x-562.)<140.&&any(notEqual(forehead,vec3(0.)))){
   float dx=q.x-562.;
   float lift=max(0.,mix(forehead.x,forehead.y,smoothstep(-38.,38.,dx)));
   float front=lift*smoothstep(214.,262.,fy)*(1.-smoothstep(316.,350.,fy))*
    (1.-smoothstep(87.,140.,abs(dx)));
   float furrow=forehead.z*(1.-smoothstep(12.,56.,abs(dx)))*smoothstep(278.,334.,fy)*(1.-smoothstep(354.,380.,fy));
   vec2 axis=vec2(2.6*furrow,3.2*front)/size;
   vec3 mean=.5*(portraitSample(face,at+axis).rgb+portraitSample(face,at-axis).rgb);
   original.rgb+=clamp((original.rgb-mean)*(.68*front+.86*furrow),vec3(-.085),vec3(.064));
  }
  vec2 a=(q-eyeLeft.xy)/eyeLeft.zw,b=(q-eyeRight.xy)/eyeRight.zw;
  bool left=dot(a,a)<dot(b,b);
  vec4 region=left?eyeLeft:eyeRight;
  vec2 center=region.xy,scale=region.zw;
  vec2 p=left?a:b;
  float blink=left?lids.x:lids.y;
  if(abs(p.x)>1.1||abs(p.y)>2.24)return original;
  float arch=max(0.,1.-p.x*p.x);
  float slope=(left?lids.z:lids.w)*p.x;
  // Verschiebe die Lider im Bild des Auges. Der Augapfel behält
  // seinen Durchmesser, auch wenn der Ghul die Augen aufreißt.
  float upper=min(.51,apertureDelta.x/scale.y);
  float top=.39+slope-(1.42+upper)*arch, bottom=.39+slope+.60*arch;
  // Ein einziges sichtbares Intervall für die Kugel. Beim Schließen
  // treffen sich die zwei Lider exakt, auch bei gehobener Wange.
  float lowerLift=min(.36,apertureDelta.y/scale.y);
  float shut=clamp(blink,0.,1.);
  float lid=mix(top,bottom-.26*arch,shut);
  float lower=bottom-mix(lowerLift,.26,shut)*arch;
  float edge=max(.065,.95/scale.y);
  float rim=smoothstep(.0,.24,arch);
  float visible=smoothstep(-edge,edge,min(p.y-lid,lower-p.y))*
    smoothstep(0.,2.*edge,lower-lid);
  float rest=top+upper*arch;
  float delta=lid-rest;
  // Die Fototextur von der ruhenden Lidkante bis zur Falte mitführen.
  // Am äußeren Rand gehen Abtastort und Steigung in die Haut über.
  float u=smoothstep(min(rest-1.04,lid-.42),lid,p.y);
  float v=1.-smoothstep(lower,bottom+.68,p.y);
  float above=min(rest-.09,p.y-delta*u);
  // Die Lidfalte bleibt am Schädel stehen, darunter kommt neue Lidhaut
  // hervor. Gedehnte Fotofalten würden beim Schließen Schlieren ziehen.
  if(layered)above=min(rest-.07,p.y);
  float below=max(bottom+.07,p.y+(bottom-lower)*v);
  vec3 skinTop=portraitSample(face,(center+vec2(p.x,above)*scale)/size).rgb;
  if(layered){
   float t=clamp((p.y-rest)/max(.1,lid-rest),0.,1.);
   float out0=smoothstep(0.,.35,lid-rest);
   float reach=smoothstep(rest-.24,rest+.04,p.y)*out0;
   if(reach>0.)skinTop=mix(skinTop,lidSkin(p,center,scale,rest,bottom,lid,t,arch,size),reach);
  }
  vec3 skinBottom=portraitSample(face,(center+vec2(p.x,below)*scale)/size).rgb;
  float boundary=mix(lid,lower,.5);
  vec3 cover=mix(skinTop,skinBottom,smoothstep(boundary-edge,boundary+edge,p.y));
  // Auf der offenen Seite der Lidkante steht der Schatten auf dem
  // Augapfel, auf der anderen Seite bleibt der Lidwulst beleuchtet.
  float distanceToLid=(p.y-lid)/edge;
  cover*=1.+.085*exp(-pow(abs(distanceToLid+2.)*.7,2.))
    -(.21+.21*shut)*exp(-distanceToLid*distanceToLid*.45);
  vec3 layer=cover;
  if(visible>0.){
   vec3 ball=eyeball(q,size,center,scale,original.rgb,left);
   float shadow=.62+.38*smoothstep(-edge,.4,p.y-lid);
   if(ghoulEyes)shadow*=.72+.28*smoothstep(0.,.85,p.y-lid);
   layer=mix(cover,ball*shadow,visible);
  }
  float blend=smoothstep(rest-1.,rest-.18,p.y)*(1.-smoothstep(bottom+.12,bottom+.64,p.y));
  return vec4(mix(original.rgb,layer,rim*blend),original.a);
 }
 // Unterkiefer der Lederjacken-Vorlage. Links liegt die beleuchtete
 // Wangenkante deutlich näher am Hals als die rechte.
 float jawEdge(float x){
  float d=abs(x-553.)*(x<553.?1.045:.98);
  return 682.-.00185*d*d-.36*max(0.,d-46.)-.30*max(0.,d-95.)
   -.70*max(0.,d-134.)-1.6*max(0.,d-151.);
 }
 // Starre Teilflächen um Schulter und Kragenansatz. Nur entlang der
 // Nähte wechseln die Bindungen. Ärmel pendeln um die Schulterkugel.
 vec2 unturn(vec2 p,vec2 pin,float angle){
  float c=cos(angle),s=sin(angle);
  return pin+mat2(c,-s,s,c)*(p-pin);
 }
 vec2 garment(vec2 pixel,vec2 screen,out float light){
  float side=pixel.x<561.?-1.:1.;
  float d=abs(pixel.x-561.);
  vec4 a=side<0.?shoulderL:shoulderR;
  vec2 root=vec2(561.+side*301.,815.);
  vec2 panel=unturn(pixel-a.xy,root,a.z);
  float h=panel.y;
  float width=abs(panel.x-561.);
  float frame=layered?1.:smoothstep(29.,92.,min(pixel.x,1122.-pixel.x))*(1.-smoothstep(1220.,1340.,h));
  float cloth=frame*smoothstep(546.+.60*max(0.,d-190.),610.+.60*max(0.,d-190.),h)
   *smoothstep(24.,85.,d)*smoothstep(95.,163.,d+.38*max(0.,h-850.));
  float arm=smoothstep(365.,432.,width+.29*(h-936.));
  vec2 sleeve=unturn(panel,root+vec2(side*125.,32.),a.w+.42*a.z);
  float hem=(side<0.?hems.x:hems.y)-.21*(width-260.);
  float lapel=(1.-smoothstep(hem-6.,hem+14.,h))*smoothstep(125.,166.,width)
   *(1.-smoothstep(318.,387.,width));
  vec2 flap=unturn(panel,vec2(561.+side*163.,627.),-1.6*a.w+1.15*a.z);
  // Kurzer Kontaktschatten unter dem freien Rand.
  float seam=exp(-abs(h-hem-12.)*.060)*smoothstep(135.,175.,width)*(1.-smoothstep(298.,350.,width));
  light=cloth*clamp(2.6*a.z+(2.2*arm-3.1*lapel+5.*side*seam)*a.w,-.14,.14);
  return mix(screen,mix(mix(panel,sleeve,arm),flap,lapel),cloth);
 }
 vec3 collar(vec2 screen,vec2 size){
  // Die obere Halshaut folgt dem Halsglied, nicht dem Unterkiefer.
  // Vor den Jackenaufschlägen und am Schal läuft der Zug auf null aus.
  float w=(1.-smoothstep(635.,855.,screen.y))*
   (1.-smoothstep(91.,147.,abs(screen.x-553.)+.18*max(0.,screen.y-666.)));
  vec2 p=screen-w*mobility*neckMotion;
  float edge=jawEdge(p.x)+4.;
  float hidden=max(0.,edge-p.y);
  // Hinter der Kinnkante liegt im Foto kein Hals. In einem weichen
  // Streifen nach unten ausweichen und die freigelegte Haut abschatten.
  vec2 skin=p;
  skin.x-=sign(p.x-553.)*min(30.,hidden*.58)*smoothstep(70.,130.,abs(p.x-553.));
  skin.y=max(p.y+hidden*1.3,jawEdge(skin.x)+4.+hidden*.35);
  vec3 tissue=portraitSample(bodyPlate,skin/size).rgb*(1.-.36*smoothstep(0.,22.,hidden));
  // Neben dem Hals liegt der Kragen oder der Hintergrund. Hier darf
  // beim Drehen kein zweiter Streifen der alten Wange stehen bleiben.
  float side=abs(p.x-553.);
  float outside=smoothstep(115.,135.,side+.1*(p.y-621.));
  float reach=1.-smoothstep(159.,191.,side);
  vec2 behind=p+vec2(sign(p.x-553.)*68.,-32.);
  vec3 backdrop=portraitSample(bodyPlate,behind/size).rgb;
  vec3 jacket=portraitSample(bodyPlate,vec2(p.x,615.+.65*(615.-p.y))/size).rgb;
  vec3 fill=mix(backdrop,jacket,smoothstep(576.,599.,p.y+.15*(side-149.)));
  float cover=reach*outside*(1.-smoothstep(593.,623.,p.y));
  return mix(tissue,fill,cover);
 }

 float contour(float x){
  float d=abs(x-255.);
  return 433.-.0052*d*d-.65*max(0.,d-54.);
 }
 // Beide Reihen in eigenen Kieferkoordinaten abtasten. Die Lippen
 // schneiden das Bild aus, ihre UVs bestimmen keine Zahnkante.
 vec3 crown(vec3 base,vec2 q,float lower){
  float side=abs(q.x);
  float u=q.x/(dental.x*mix(16.8,13.3,lower))+lower*.26;
  float x=abs(fract(u)-.5)*2.;
  float tooth=floor(u);
  float stain=dental.z*fract(sin(tooth*31.7+lower+1.7)*41.3);
  float y=mix(-q.y,q.y,lower);
  float arc=side*side*.00135;
  float edge=y-arc-stain*1.65-1.6*pow(x,4.);
  float root=dental.y*mix(18.,12.,lower)-y;
  float coverage=smoothstep(-.55,.55,min(edge,root))
    *(1.-smoothstep(.85,1.,x))*(1.-smoothstep(51.*dental.w,65.*dental.w,side));
  float bevel=1.-.33*x*x-.2*exp(-abs(edge))-.28*smoothstep(3.,16.,y);
  vec3 enamel=enamelTint*bevel*(1.-.26*lower-.18*stain-.004*min(side,65.));
  return mix(base,enamel,coverage);
 }
 vec4 mouth(){
  vec3 screen=vec3(gl_FragCoord.x,1402.-gl_FragCoord.y,1.);
  vec2 top=(upperRow*screen).xy,bottom=(lowerRow*screen).xy;
  // MSAA kann das Pixelzentrum außerhalb des sehr schmalen Dreiecks
  // abtasten. Material per flat wählen und die lokale Öffnung in Pixeln
  // auswerten. Im Kontaktschatten verschwindet zuerst der Zahnschmelz.
  float span=1./max(length(vec2(dFdx(oral.y),dFdy(oral.y))),.001);
  float inset=span*min(oral.y,1.-oral.y);
  float exposed=smoothstep(1.95,4.75,span)*smoothstep(-.25,1.35,inset);
  float tongue=smoothstep(-12.,4.,bottom.y)*(1.-smoothstep(20.,50.,abs(bottom.x)));
  vec3 base=vec3(.069,.024,.016)+tongue*vec3(.29,.086,.055);
  vec3 teeth=crown(crown(base,bottom,1.),top,0.);
  // Nur der weiche Schlagschatten liegt im Raum der Lippen.
  float shade=smoothstep(.0,.21,min(oral.y,1.-oral.y))
    *(1.-smoothstep(.48,1.,abs(oral.x)/(1.-.52*purse)));
  teeth=mix(vec3(.135,.045,.028),teeth,exposed);
  return vec4(teeth*(.25+.75*shade)*(1.-.38*purse),1.);
 }
 // Kulisse steht, der Körper folgt Atmung und Schultern, der Kopf liegt mit
 // eigener Deckung darüber. Kein Bildteil wird über eine Kante gezogen.
 // Overall in Porträtpixeln. Vom Kragen über den Reißverschluss
 // bis zu den Taschen kippt der Stoff um eine gemeinsame Achse.
 vec2 suitUV(vec2 pixel){
  vec2 p=pixel-chest.xy;
  float x=p.x-574.;
  float d=abs(x);
  if(leather){
   p=unturn(p,vec2(574.,932.),chest.w/455.);
   float side=sign(x);
   vec4 joint=x<0.?shoulderL:shoulderR;
   // Die 13 sitzt auf einer zusammenhängenden Stoffbahn.
   float printArea=smoothstep(1010.,1110.,p.y)*smoothstep(80.,178.,x)*(1.-smoothstep(365.,460.,x));
   float shoulder=mix(smoothstep(138.,432.,d),.40,printArea);
   float sleeve=(1.-printArea)*smoothstep(328.,463.,d+.10*(p.y-1040.));
   float fall=smoothstep(930.,1402.,p.y);
   // Der Flicken folgt dem Ärmel, der Aufdruck der Brust.
   vec2 drag=joint.xy*placed.z-chest.xy-vec2(side*chest.z,side*chest.w-1.5*chest.z);
   p-=shoulder*vec2(side*.69,-.55)*chest.z*(1.-.52*mix(fall,.55,printArea));
   p-=sleeve*clamp(drag,vec2(-2.),vec2(2.))*(.26+.54*fall);
   // Die beiden Kragenspitzen sind unterschiedlich lang.
   vec2 tip=x<0.?vec2(294.,1085.):vec2(854.,1037.);
   float flap=1.-smoothstep(15.,162.,length(p-tip));
   p-=flap*vec2(.24*side,.72)*clamp(joint.w*51.,-1.4,1.4);
  }
  float neck=(1.-smoothstep(758.,935.,p.y))*(1.-smoothstep(125.,182.,abs(p.x-555.)));
  return p-neck*neckMotion*placed.z;
 }
 vec3 figure(vec2 pixel,vec2 size){
  vec2 rigPixel=(pixel-placed.xy)/placed.z;
  vec2 screen=rigPixel-bodyOffset/placed.z;
  float light=0.;
  if(!overall&&leather&&rigPixel.y>530.)screen=garment(rigPixel,screen,light);
  float neck=(1.-smoothstep(655.,800.,screen.y))*(1.-smoothstep(104.,150.,abs(screen.x-561.)));
  // Der Strick gibt dem Kinn nur teilweise nach.
  if(bodyFront)neck=.85*(1.-smoothstep(700.,815.,screen.y))*(1.-smoothstep(195.,235.,abs(screen.x-561.)));
  screen-=neck*neckMotion;
  vec4 body=overall?texture(bodyPlate,suitUV(pixel)/size):portraitSample(bodyPlate,screen/size);
  body.rgb*=1.+light*(.42+body.r);
  vec4 head=skinAt(size);
  vec3 scene=texture(fringe,pixel/size).rgb;
  if(bodyFront)return mix(mix(scene,strainMap(head.rgb),head.a),body.rgb,body.a);
  scene=mix(scene,body.rgb,body.a);
  return mix(scene,strainMap(head.rgb),head.a);
 }
 void main(){
  if(regionId< -1.5){
   if(!layered&&gl_FragCoord.y>1354.)discard;
   vec3 tint=mix(strandDark,strandLight,oral.x);
   color=vec4(tint,uv.y*(1.-smoothstep(.0,1.,abs(uv.x))));
   return;
  }
  if(regionId>=0.&&fixedTeeth){
   color=mouth();
   return;
  }
  if(inspect){
   // Ableitungen der tatsächlich projizierten Dreiecke liefern die Normale.
   vec3 pos=vec3(gl_FragCoord.xy,surface.x);
   vec3 normal=normalize(cross(dFdx(pos),dFdy(pos)));
   vec2 xy=nora?(uv*512.-vec2(-94.44,7.12))/.62:layered?(uv*vec2(1122.,1402.)-placed.xy)/placed.z:uv*vec2(1122.,1402.);
   vec2 grid=(xy-vec2(282.,126.))/24.;
   vec2 dist=abs(fract(grid+.5)-.5)/max(fwidth(grid),vec2(.0001));
   if(surface.y<0.)discard;
   float light=max(0.,dot(normal,normalize(vec3(-.5,.65,.72))));
   float rim=pow(1.-abs(normal.z),2.);
   vec3 tint=mix(vec3(.24,.43,.43),vec3(.74,.87,.77),light);
   vec3 albedo=skinAt(nora?vec2(512.):vec2(1122.,1402.)).rgb;
   vec3 lit=mix(tint,albedo,.5)*(.62+.52*light)+rim*vec3(.12,.34,.28);
   float line=1.-smoothstep(.16,1.05,min(dist.x,dist.y));
   color=vec4(oral.y<0.?strainMap(mix(lit,vec3(.44,1.,.86),.47*line)):vec3(.09,.06,.05),1.);
   return;
  }
  if(regionId<0.){
   vec2 size=nora?vec2(512.):vec2(1122.,1402.);
   // Körperplatte und Haut teilen den Brustkorbversatz. Kiefer und
   // lokale Kopfdrehung dürfen die Jacke nicht zusätzlich ziehen.
   vec2 pixel=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);
   vec2 screen=pixel-bodyOffset;
   if(layered){
    color=vec4(figure(pixel,size),1.);
    return;
   }
   // Der obere Metallrand liegt vor dem bewegten Haar. Beim Nicken
   // darf er weder mitwandern noch ein zweites Mal im Bild erscheinen.
   if(vault){
    vec4 head=skinAt(size);
    float alpha=vaultAlpha(vaultUV(uv),head.rgb);
    if(pixel.y<40.)alpha=0.;
    color=vec4(mix(vaultBase(pixel,size),strainMap(head.rgb),alpha),1.);
    return;
   }
   float rim=48.;
   if(!nora&&plateCount==0&&(pixel.y<rim||pixel.y<130.&&abs(pixel.x-561.)>445.)){
    color=portraitSample(face,pixel/size);
    return;
   }
   vec4 moving=skinAt(size);
   moving.rgb=strainMap(moving.rgb);
   if(plateCount>0){
    vec3 base=portraitSample(bodyPlate,screen/size).rgb;
    vec3 result=mix(base,moving.rgb,moving.a);
    if(plateCount==3){
     // Freie Strähnen folgen dem Kopf auch über Brauen und Mund.
     vec2 local=pixel-photoPose.zw;
     vec2 source=vec2(dot(local,photoPose.xy),dot(local,vec2(-photoPose.y,photoPose.x)));
     vec4 hair=texture(fringe,source/size);
     if(all(greaterThanEqual(source,vec2(0.)))&&all(lessThan(source,size)))
      result=mix(result,hair.rgb,hair.a);
    }
    color=vec4(result,1.);
    return;
   }
   vec2 q=uv*size;
   if(!nora){
    if(q.y<rim){
     moving=portraitSample(face,vec2(q.x,rim+.5)/size);
    }
    float lower=smoothstep(498.,548.,q.y)*
     (1.-smoothstep(164.,212.,abs(q.x-553.))*(1.-smoothstep(558.,592.,q.y)));
    float under=smoothstep(-5.,6.,q.y-jawEdge(q.x));
    float fixedPart=max(lower*under,smoothstep(682.,718.,q.y));
    if(fixedPart>0.){
     float light=0.;
     if(leather&&pixel.y>530.)screen=garment(pixel,screen,light);
     vec3 cloth=collar(screen,size);
     moving.rgb=mix(moving.rgb,cloth*(1.+light*(.42+cloth.r)),fixedPart);
    }
    color=vec4(moving.rgb,1.);
    return;
   }
   float k=.62;
   float dist=contour(q.x)-q.y+chinDelta*(1.-smoothstep(28.,100.,abs(q.x-255.)));
   float mask=1.-smoothstep(159.,201.,abs(q.x-255.)/k);
   mask*=smoothstep(470.,534.,(q.y-363.)/.62+574.);
   float stationary=mask*(1.-smoothstep(-6.,6.,dist/k));
   // Die Kinnkante gehört zur Haut. Ein Schnitt in Bildschirmhöhe
   // würde das Kinn beim Nicken oder Öffnen des Kiefers abschneiden.
   stationary=max(stationary,smoothstep(449.,455.,screen.y));
   // Bei leichtem Nicken rückt die Kontur nach oben. Den verdeckten Hals
   // aus einem schmalen Streifen direkt unter dem Kinn fortsetzen.
   if(stationary>0.){
    float edgeY=contour(screen.x);
    vec2 sampleAt=screen;
    float extend=max(0.,edgeY+3.*k-screen.y);
    sampleAt.y+=extend*1.32;
    // Neben dem Hals aus dem Hintergrund abtasten, damit beim
    // Neigen keine zweite Wangenkante aus der Vorlage zurückbleibt.
    float outside=smoothstep(78.,88.,abs(screen.x-256.));
    sampleAt.y=mix(sampleAt.y,max(414.,screen.y),outside);
    vec3 base=portraitSample(bodyPlate,sampleAt/size).rgb;
    moving.rgb=mix(moving.rgb,base,stationary);
   }
   color=vec4(moving.rgb,1.);
   return;
  }
  // Oberkiefer bleibt oben, der untere Zahnbogen und die Zunge folgen dem Kinn.
  float x=oral.x, d=abs(x)/(1.-.52*purse), y=oral.y;
  float space=gap*(1.-smoothstep(0.,1.,d));
  float lower=(1.-y)*space, upper=y*space;
  float edge=smoothstep(.0,.24,min(y,1.-y))*(1.-smoothstep(.48,1.,d));
  float tongue=smoothstep(.48,.89,y)*(1.-smoothstep(.28,.65,d));
  vec3 c=vec3(.069,.024,.016)+tongue*vec3(.29,.086,.055);
  float side=step(.49,y);
  // Die Lippen begrenzen den sichtbaren Ausschnitt. Die Zahnbreite
  // bleibt im lokalen Maßstab, nur die untere Reihe folgt seitlich.
  float u=(localX-side*jawSide)/74.*mix(4.3,5.1,side)+side*.34;
  float tooth=fract(u)-.5;
  float stain=fract(sin(floor(u)*31.7+side)*41.3);
  float depth=mix(upper,lower,side);
  float rim=mix(10.5,6.0,side)-stain*2.7-7.*tooth*tooth-5.*d;
  float visible=(1.-.86*purse)*smoothstep(4.,15.,gap)*(1.-smoothstep(rim-.6,rim+.7,depth));
  vec3 enamel=vec3(.76,.575,.37)*(.95-.32*side-.2*stain-.9*tooth*tooth);
  c=mix(c,enamel,visible*(1.-smoothstep(.404,.50,abs(tooth))));
  color=vec4(mix(vec3(.108,.039,.023),c,.18+.82*edge),1.);
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const aperture=gl.getUniformLocation(program,'gap')
 const ghoulEyes=gl.getUniformLocation(program,'ghoulEyes')
 const purse=gl.getUniformLocation(program,'purse')
 const image=new Image()
 image.src='../quelle/ghoul-lederjacke.png'
 await image.decode()
 const photo=document.createElement('canvas')
 photo.width=photo.height=512
 const nora=await createNora(photo,noraProfile)
 function texture(source){
  const handle=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D,handle)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source)
  return handle
 }
 const ghoulTexture=texture(image), noraTexture=texture(photo)
 const noraBase=new Image()
 noraBase.src=noraProfile.portrait
 await noraBase.decode()
 const portraitTexture=texture(noraBase)
 const uniforms=Object.fromEntries(['shoulderL','shoulderR','leather','overall','chest','apertureDelta','forehead','fixedTeeth','upperRow','lowerRow','vault','inspect','showStrain','showBinding','jawSide','gaze','eyeLeft','eyeRight','lids','chinDelta','neckMotion','nora','bodyPlate','fringe','plateCount','photoPose','layered','bodyFront','globeShape','lidShape','lidPores','placed','strandDark','strandLight','enamelTint','irisAt','dental','hems','upperShift'].map(name=>[name,gl.getUniformLocation(program,name)]))
 gl.uniform1i(uniforms.bodyPlate,1)
 gl.uniform1i(uniforms.fringe,2)
 // Körper, Kopf und Kulisse einer Figur. Netz und Haare erst beim ersten Laden.
 render.loadFigure=(id,images)=>{
  const fig=figures[id],m=grid(false,fig)
  m.fig=fig
  m.skin=createGhoulSkin(m)
  m.surface=cheekSurface(m)
  m.locks=figureLocks(fig,m.vertices)
  m.strands=makeFlyaways(gl,true,fig)
  // makeFlyaways bindet eigene Puffer, danach wieder das Gesichtsnetz.
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  m.textures=images.map(texture)
  if(gl.getError()!==gl.NO_ERROR)throw Error('Ebenen passen nicht in den Grafikspeicher.')
  figureModels.set(id,m)
  model=null
 }
 const figureModels=new Map()
 let vaultTexture,vaultMask
 render.loadVault=image=>{
  vaultTexture=texture(image)
  // Pfad in Originalpixeln. Rot und Grün bleiben unabhängig, damit
  // dunkle Locken im Inneren und feine helle Außenhaare erhalten bleiben.
  const mask=document.createElement('canvas')
  mask.width=1199;mask.height=1312
  const ctx=mask.getContext('2d')
  const hair=`M386 369 Q374 335 359 305 Q337 260 344 210
   Q349 154 397 150 C378 91 432 53 478 63 Q443 99 489 110
   C576 4 685 29 734 148 Q792 152 817 242 Q823 287 793 367`
  const outline=new Path2D(hair+`
   C813 348 818 399 808 430 Q809 492 783 498 Q771 501 763 496
   C756 583 705 612 647 630 Q601 644 548 630
   C487 605 439 582 428 500 Q384 511 382 428 C369 402 372 362 386 365 Z`)
  ctx.fillStyle='black';ctx.fillRect(0,0,mask.width,mask.height)
  ctx.filter='blur(1.1px)'
  ctx.fillStyle='red';ctx.fill(outline)
  ctx.globalCompositeOperation='lighter'
  ctx.strokeStyle='lime';ctx.lineWidth=44;ctx.lineJoin='round'
  ctx.filter='blur(4px)';ctx.stroke(new Path2D(hair))
  vaultMask=texture(mask)
 }
 let plates=[]
 render.plates=images=>{
  const next=images.map(texture)
  if(gl.getError()!==gl.NO_ERROR){
   next.forEach(t=>gl.deleteTexture(t))
   throw Error('Ebenen passen nicht in den Grafikspeicher.')
  }
  plates.forEach(t=>gl.deleteTexture(t))
  plates=next
 }
 const unit=t=>clamp(t,0,1)
 function smooth(t){const u=unit(t);return u*u*(3-2*u)}
 const bell=(x,y)=>Math.exp(-x*x-y*y)
 // Die geschlossene Lippenkante läuft durch diese Stützstellen.
 const edge=[578,576,574,573,574,574,575,576,579]
 function seam(x){
  const f=clamp((x-486)/19,0,7.999),i=Math.floor(f)
  return (edge[i]+(edge[i+1]-edge[i])*(f-i)-574)*smooth((103-Math.abs(x-562))/27)
 }
 // 1 = starre Kinnplatte, 0 = vom Unterkiefer frei. Die seitlichen
 // Äste beginnen höher. Die beiden Lippenkanten bleiben auch bei
 // gesenktem Unterkiefer vollständig unter Kontrolle des Lauts.
 function jawWeight(x,y){
  const side=Math.abs(x)
  const rise=smooth((side-74)/60)
  // Unter der Lippe den Hub über die ganze Strecke verteilen.
  // Eine reine S-Kurve konzentriert die Dehnung auf die Mitte.
  const t=unit((y+64*rise)/(60+36*rise))
  const attachment=t+(smooth(t)-t)*(.5+.5*rise)
  return attachment*smooth((195-side)/70)*smooth((219-y)/109)
 }
 const restShoulders=[[260,815],[862,815],[561,866]]
 const hinges=[[393,452],[740,452]],skull=[561,416]
 const anchors=[[393,452],[476,395],[644,395],[740,452],[568,481],[462,350],[660,350],
  [444,532],[684,532],[561,674],[488,574],[636,574],[562,574,-1],[562,574,1]]
 const features=['Kiefer links','Auge links','Auge rechts','Kiefer rechts','Nase','Braue links','Braue rechts',
  'Wange links','Wange rechts','Kinn','Mundwinkel links','Mundwinkel rechts','Lippenschluss']
 const handles=anchors.slice(0,13).map((point,i)=>({id:'f'+i,label:features[i],point}))
 handles.push({id:'head',label:'Kopfmitte',point:skull},{id:'neck',label:'Halsachse',point:[561,691]})
 // Links/rechts bezieht sich auf das Bild. Bestehende Griff-IDs bleiben stabil.
 const ears=[[329,410],[367,498],[771,410],[738,493]]
 const noraEars=[[355,385],[386,490],[775,386],[744,494]]
 function locationOf(handle,isNora){
  const i=ears.indexOf(handle.point)
  return isNora&&i>=0?noraEars[i]:handle.point
 }
 const earNames=['Ohr links · Spitze','Ohr links · Läppchen','Ohr rechts · Spitze','Ohr rechts · Läppchen']
 ears.forEach((point,i)=>handles.push({id:'f'+(14+i),label:earNames[i],point}))
 const lattice=[]
 for(let y=126;y<773;y+=24){
  for(let x=282;x<841;x+=24){
   if(Math.hypot((x-561)/290,(y-421)/353)>1)continue
   lattice.push({id:'g'+x+'_'+y,label:'Netz '+x+' / '+y,point:[x,y]})
  }
 }
 const torsoGrips=['Schulter links','Schulter rechts','Brustbein','Brustkorb unten'].map((label,i)=>
  ({id:'body'+i,label,point:restShoulders[i]||[561,1340]}))
 render.grips={face:handles,grid:lattice}
 const controlsById=new Map([...handles,...lattice,...torsoGrips].map(h=>[h.id,h]))
 render.dockName=id=>controlsById.get(id)?.label
 // Die beiden Lippenkanten und der Mundinnenraum teilen dieselbe Korrektur.
 // Nur beim Ziehen neu berechnen. Die Sprachspur skaliert das zweite Feld pro Bild.
 function prepareWarp(m,changes,bindings){
  const signature=JSON.stringify([changes,bindings])
  if(m.warpKey===signature)return
  m.warpKey=signature
  const offsets=new Map()
  m.support??=new Map()
  for(const [id,delta] of Object.entries(changes)){
   const handle=controlsById.get(id)
   if(!handle||id==='neck')continue
   // Beim nächsten Mausereignis nur die betroffenen Dreiecke neu gewichten.
   const point=bindings[id]||locationOf(handle,m.isNora)
   if(m.support.get(id)?.point!==point){
    const [cx,cy]=point,radius=id.startsWith('g')?54:ears.includes(handle.point)?65:92
    const nearby=[]
    for(const v of m.vertices){
     const d=Math.hypot(v.u-cx,v.v-cy)
     if(d<radius)nearby.push([v,smooth(1-d/radius)])
    }
    m.support.set(id,{point,nearby})
   }
   for(const [v,weight] of m.support.get(id).nearby){
    let a=offsets.get(v)
    if(!a)offsets.set(v,a=[0,0,0,0])
    for(let i=0;i<4;i++)a[i]+=weight*delta[i]
   }
  }
  for(const v of m.vertices){v.rx=v.u;v.ry=v.v}
  m.warp=[...offsets]
  // Ruhekorrekturen mitdrehen. Ein nachträglicher Versatz in Bildachsen
  // würde die Abstände auf der gekippten Kinnfläche verändern.
  for(const [v,a] of m.warp){v.rx+=a[0]/m.k;v.ry+=a[1]/m.k}
 }
 const axis=(n,a,b,step)=>{
  const v=[]
  for(let i=0;i<a;i+=12)v.push(i)
  for(let i=a;i<=b;i+=step)v.push(i)
  for(let i=b+12;i<n;i+=12)v.push(i)
  return [...v,n]
 }
 // Gemeinsamer Raum, Nora hat eine andere Bildgröße und eine engere Kadrierung.
 function grid(isNora,fig){
  const w=isNora?512:1122,h=isNora?512:1402,k=fig?fig.k:isNora ? .62 : 1
  const ox=fig?fig.mouth[0]-562*k:isNora?254-562*k:0,oy=fig?fig.mouth[1]-574*k:isNora?363-574*k:0
  // Das feine Raster muss genau auf der Lippennaht liegen.
  const line=fig?.mouth[1],mid=fig?.mouth[0]
  const near=5*Math.round(24*k),tall=5*Math.round(14.7*k)
  const xs=fig?axis(w,mid-near,mid+near,5):isNora?axis(w,184,324,5):axis(w,442,682,4)
  const ys=fig?axis(h,line-tall,line+tall,5):isNora?axis(h,300,420,5):axis(h,502,646,4)
  const cut=isNora?-1:ys.indexOf(line??574)
  if(cut>=0)ys.splice(cut,0,line??574)
  const vertices=[],indices=[],cols=xs.length
  function vertex(x,y,side,oral=-1){
   const u=(x-ox)/k,v=(y-oy)/k
   const curve=fig?figureSeam(fig,x)*smooth((103-Math.abs(u-562))/27):isNora?0:seam(u)
   const sy=v+(isNora?0:curve*smooth(1-Math.abs(v-574)/62))
   // Augen und Stirn auf die Muskelzonen des Ghuls beziehen.
   const face=fig?fig.lift*smooth((540-sy)/90):0,fv=sy-face
   const dx=u-561
   // Erst außerhalb von Scheitel, Ohren und losen Strähnen zum
   // Hintergrund übergehen. Die Randzeilen bleiben auf dem Canvas.
   const ax=Math.abs(dx)
   const top=unit(y/(fig?24:isNora?42:48+66*smooth((ax-150)/160)))
   // Mit eigener Kopfebene müssen nur noch die Bildränder ruhen.
   const sideFade=fig?smooth(Math.min(x,w-x)/60):smooth(((isNora?402:480)-ax)/(isNora?118:160))
   const bottom=(fig?880:820)-(fig?70:165)*smooth((ax-130)/128)
   const jaw=jawWeight(u-562,v-574)
   // Das Gewebe vor dem Kiefer gleitet nach unten. In der Tiefe
   // verteilt sich sein Zug vom Kinn bis unter das Jochbein.
   // An der Nase bleibt die Haut beim Oberkiefer.
   const bridge=44*smooth((88-Math.abs(dx))/64)
   const glide=Math.max(jaw,smooth((v-454-bridge)/(152-bridge*.5))*
    smooth((218-Math.abs(dx))/90)*smooth((793-v)/109))
   const mask=Math.max(jaw,sideFade*top*smooth((bottom-v)/116))
   // Die Nasenspitze und der Haaransatz sind feste Grenzen der Mimik.
   // Eine große Nase bleibt beim Sprechen fest am Schädel.
   const [noseY,noseX]=fig?.nose||[498,0]
   const mouth=smooth((v-noseY+78*smooth((ax-32-noseX)/52))/62)*smooth((184-ax)/34)
   const bv=v-face
   const brow=1.9*bell((Math.abs(u-562)-94)/67,(bv-350)/34)*
    smooth((bv-272)/32)*smooth((420-bv)/38)*smooth((155-ax)/36)
   // Ellipsoid mit Stirn, Augenhöhlen, Jochbein, Nasenrücken und Kinn.
   // Das Tiefenfeld wird nur einmal aufgebaut, die Regler skalieren es live.
   const skullWidth=215-35*smooth((sy-480)/156)
   const head=1-(dx/skullWidth)**2-((sy-387)/304)**2
   const left=dx<0,earX=fig?fig.ears[left?0:1]:isNora?(left?370:759):(left?348:756)
   const earY=fig?fig.ears[2]:isNora?435:left?450:448
   const ex=(u-earX+(left?-1:1)*(sy-earY)*.38)/(isNora?31:45),ey=(sy-earY)/76
   const ear=1-ex*ex-ey*ey
   const auricle=smooth((ear+.92)/1.58)
   const edge=Math.max(head,ear)
   const dome=149*(Math.sqrt(Math.max(.04,head+.08))-.2)
   const detail=24*bell((ax-101)/57,(sy-475)/76)-20*bell((ax-86)/48,(sy-395)/32)
    +14*bell((ax-85)/72,(sy-349)/23)+39*bell(dx/32,(sy-437)/67)
    +42*bell(dx/42,(sy-482)/29)+23*bell(dx/72,(sy-572)/42)+35*bell(dx/79,(sy-642)/43)
   const z=71+dome+detail+auricle*(14-22*bell(ex/.53,ey/.7))
   const torso=isNora?null:torsoWeights(u,sy,mask)
   // In Ruhekoordinaten gewichten. Der Bereich der Naht, Augenhöhlen
   // und Ohren bleibt frei. Die Haut über dem Kinn darf am Knochen gleiten.
   const axM=Math.abs(u-562)
   let pads=null
   if(!isNora&&axM<193&&v>422&&v<729){
    const mask=smooth((v-422)/38)*smooth((193-axM)/43)*smooth((729-v)/50)*
     smooth((Math.hypot(axM/83,(v-574)/33)-1)/.42)
    pads={low:mask*bell((axM-108)/56,(v-548)/58),
     high:mask*bell((axM-110)/58,(v-482)/48),
     nose:mask*bell((axM-36)/22,(v-499)/28),
     chin:mask*bell(axM/68,(v-650)/48)}
   }
   const throat=!isNora&&sy>687&&sy<865&&axM<131?
    bell((axM-58)/35,(sy-762)/56)*smooth((sy-687)/42)*smooth((865-sy)/48)*smooth((131-axM)/41):0
   // Im Porträt bleiben Mundnaht und Zahnflächen in derselben Ebene.
   // Das Relief lässt Nase und Ohren unterschiedlich weit mitdrehen.
   const relief=(z-156)*smooth((Math.hypot(ax/121,(sy-574)/62)-1)/.65)
   vertices.push({relief,throat,u,v:sy,fv,torso,jaw,glide,mouth,brow,pads,strain:0,localY:v-574,side,mask,z,edge,auricle,left,s: x/w,t:(sy*k+oy)/h,oral})
  }
  function quad(i,n){indices.push(i,i+1,i+n,i+1,i+n+1,i+n)}
  ys.forEach((y,j)=>xs.forEach((x,i)=>{
   vertex(x,y,j<=cut?-1:1)
   if(i+1<cols&&j+1<ys.length&&j!==cut)quad(j*cols+i,cols)
  }))
  if(!isNora){
   const offset=vertices.length
   for(const side of [-1,1])xs.forEach(x=>vertex(x,574,side,(side+1)/2))
   for(let i=0;i<cols-1;i++)quad(offset+i,cols)
  }
  return {isNora,w,h,k,ox,oy,vertices,indices:new Uint16Array(indices),cols,xs,ys,cut}
 }
 const models=[grid(false),grid(true)]
 // Bindung im Ruhemodell. Seitliche Büschel, Stirnlocke und Deckhaar
 // getrennt gewichten. Abstand zu Ohren, Schläfen, Metallrand und Kragen.
 const locks=[],nape=[]
 for(const point of models[0].vertices){
  const {u:x,v:y,left}=point,d=Math.abs(x-557)
  // Unter dem Ohr verläuft die Haargrenze wieder nach innen.
  // Sanfter Übergang vor dem Jackenkragen, der Ohrknorpel bleibt frei.
  if(y>425&&y<590&&d>145&&d<315){
   const below=smooth((y-(left?510:492))/33)
   const outside=smooth((d-256)/26)*smooth((y-425)/46)
   const edge=smooth((d-(left?166:161))/32)*smooth((315-d)/55)
   const w=Math.max(below,outside)*edge*smooth((590-y)/32)
   if(w)nape.push({point,mode:left?4:5,w})
  }
  if(y<55||y>575||d>365)continue
  const behind=smooth((y-319)/53)
  const edge=smooth((d-152-(left?102:105)*behind)/38)
  const ends=smooth((d-132-96*behind)/68)*smooth((y-99)/223)
  const guard=smooth((365-d)/54)*smooth((574-y)/66)
  const bang=left?smooth((x-336)/36)*smooth((435-x-.44*(y-290))/36)*
   smooth((y-117)/175)*smooth((374-y)/55):0
  const loose=guard*edge*ends*(.85+.15*Math.sin(.084*d+.031*y))*(1-bang)
  const crest=smooth((y-55)/26)*smooth((123-y)/38)*smooth((260-d)/130)
  if(loose+bang+crest)locks.push({point,side:left?0:1,loose,bang,crest})
 }
 models[0].skin=createGhoulSkin(models[0])
 for(const m of models)m.surface=cheekSurface(m)
 const flyaways=makeFlyaways(gl),fineStrands=makeFlyaways(gl,true)
 const buffer=gl.createBuffer()
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 const stride=14
 for(let i=0;i<6;i++){
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,i===5?4:2,gl.FLOAT,false,stride*4,i*8)
 }
 let model,stream
 function nearest(values,x){
  let a=0,b=values.length-1
  while(a+1<b){
   const mid=(a+b)>>1
   if(values[mid]<x)a=mid
   else b=mid
  }
  return x-values[a]<values[b]-x?a:b
 }
 // Den sichtbaren Treffer im selben Dreieck wie WebGL zurück in die Textur
 // abbilden. Bei überlappenden Flächen im Relief gewinnt die vorderste.
 function texturePoint(m,x,y,depth){
  let hit,best=-Infinity
  const {indices,vertices}=m
  for(let i=0;i<indices.length;i+=3){
   const a=vertices[indices[i]],b=vertices[indices[i+1]],c=vertices[indices[i+2]]
   if(a.oral>=0)break
   const bx=b.x-a.x,by=b.y-a.y,cx=c.x-a.x,cy=c.y-a.y
   const det=bx*cy-cx*by
   if(Math.abs(det)<1e-6)continue
   const u=((x-a.x)*cy-(y-a.y)*cx)/det,v=(bx*(y-a.y)-by*(x-a.x))/det
   if(u<0||v<0||u+v>1)continue
   const mix=key=>a[key]*(1-u-v)+b[key]*u+c[key]*v
   if(depth&&(mix('edge')<0||mix('depth')<best))continue
   best=mix('depth')
   hit=[mix('u'),mix('v')]
  }
  return hit
 }
 // Gegenrichtung für frei platzierte Griffe zwischen zwei Rasterlinien.
 function projected(m,[u,v],delta=false){
  const {k,ox,oy,xs,ys,vertices,cols,cut}=m
  const x=u*k+ox,y=v*k+oy
  let i=nearest(xs,x),j=nearest(ys,y)
  i=clamp(i-+(x<xs[i]),0,xs.length-2)
  j=clamp(j-+(y<ys[j]),0,ys.length-2)
  if(j===cut)j++
  const at=(i,j)=>vertices[j*cols+i]
  const tx=clamp((x-xs[i])/(xs[i+1]-xs[i]))
  const row=r=>at(i,r).v*(1-tx)+at(i+1,r).v*tx
  const ty=clamp((v-row(j))/(row(j+1)-row(j)))
  const a=at(i,j),b=at(i+1,j),c=at(i,j+1),d=at(i+1,j+1)
  const mix=key=>tx+ty<=1?a[key]*(1-tx-ty)+b[key]*tx+c[key]*ty:
   d[key]*(tx+ty-1)+b[key]*(1-ty)+c[key]*(1-tx)
  if(delta)return [mix('x')+mix('rigX')-mix('s')*m.w,mix('y')+mix('rigY')-mix('t')*m.h]
  return [mix('x'),mix('y')]
 }
 // Jeder Drehpunkt wirkt einmal auf seinen ganzen Ast. Überlappende
 // Segmente zählen mit dem stärksten Gewicht. Ein Anker beendet den Ast.
 function rigWeights({vertices,w,h},nodes){
  const branches=nodes.map(()=>[])
  nodes.forEach((node,i)=>{
   if(node.parent!=null)branches[node.parent].push(i)
  })
  // Beim Ziehen ruht das Rig. Die Gewichte erst bei der ersten
  // tatsächlichen Drehung oder beim Festhalten eines Ankers berechnen.
  const cache=[]
  return index=>{
   if(cache[index])return cache[index]
   const node=nodes[index]
   const segments=[]
   function visit(i){
    const a=nodes[i]
    if(a.kind==='pin')return
    for(const child of branches[i]){
     const b=nodes[child],dx=b.x-a.x,dy=b.y-a.y
     segments.push({a,b,dx,dy,len2:dx*dx+dy*dy||1})
     visit(child)
    }
   }
   visit(index)
   const nearby=[]
   for(const v of vertices){
    const px=v.s*w,py=v.t*h,x=px-node.x,y=py-node.y
    let d2=(x*x+y*y)/(node.radius*node.radius)
    for(const {a,b,dx,dy,len2} of segments){
     const u=px-a.x,t=py-a.y,f=unit((u*dx+t*dy)/len2)
     const r=a.radius+f*(b.radius-a.radius)
     d2=Math.min(d2,((u-f*dx)**2+(t-f*dy)**2)/(r*r))
    }
    if(d2<1)nearby.push({v,x,y,weight:smooth(1-Math.sqrt(d2))})
   }
   cache[index]=nearby
   return nearby
  }
 }
 function render(isNora,p,layers){
  const fig=p.figure&&figureModels.get(p.figure)?.fig
  const m=fig?figureModels.get(p.figure):models[+isNora]
  if(model!==m){
   model=m
   overlay.width=canvas.width=m.w
   overlay.height=canvas.height=m.h
   gl.viewport(0,0,m.w,m.h)
   gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.indices,gl.STATIC_DRAW)
   stream=new Float32Array(m.vertices.length*stride)
  }
  const {w,h,k,ox,oy}=m
  const {depth,yaw:orbit,pitch:elevation}=p.view
  const {curve,earLeft,earRight}=p.shape
  gl.uniform1i(uniforms.inspect,+depth)
  gl.uniform1i(uniforms.showStrain,layers.strain?1:0)
  gl.uniform1i(uniforms.showBinding,p.v2?.map?1:0)
  if(depth){
   gl.enable(gl.DEPTH_TEST)
   gl.depthFunc(gl.LEQUAL)
   gl.clearColor(.061,.076,.073,1)
   gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  }else gl.disable(gl.DEPTH_TEST)
  const changes=p.changes
  const bindings=p.bindings||{}
  render.pick=(x,y)=>texturePoint(m,x,y,depth)
  prepareWarp(m,changes,bindings)
  const amount=p.editing?+p.driven:unit(p.gap/18)
  function shift(id,i){
   const d=changes[id]
   return d?d[i]+amount*d[i+2]:0
  }
  const neck=bindings.neck||[561,691]
  const neckX=neck[0]+shift('neck',0)/k,neckY=neck[1]+shift('neck',1)/k
  const {roll,yaw,pitch,gap,width,tilt,brow,chin,cheek,corner,round}=p
  const stack=isNora||p.vault||fig?[]:plates
  const portraitBase=p.vault?vaultTexture:fig?m.textures[1]:ghoulTexture
  gl.uniform1i(ghoulEyes,!!fig||!isNora&&!stack.length&&portraitBase===ghoulTexture)
  gl.uniform1i(uniforms.layered,!!fig)
  gl.uniform1i(uniforms.bodyFront,!!fig?.front)
  gl.uniform3fv(uniforms.lidShape,fig?.lid||[0,0,1.25])
  gl.uniform3fv(uniforms.lidPores,fig?.pores||[0,0,0])
  gl.uniform3fv(uniforms.globeShape,fig?.globe||[1,41,.28])
  gl.uniform3f(uniforms.placed,ox,oy,k)
  gl.uniform1f(uniforms.upperShift,fig?.lift||0)
  gl.uniform4fv(uniforms.irisAt,fig?.iris||[475.8,393,646.5,393])
  gl.uniform4fv(uniforms.dental,fig?.teeth.size||[1,1,1,1])
  gl.uniform3fv(uniforms.enamelTint,fig?.teeth.tint||[.79,.62,.42])
  gl.uniform2fv(uniforms.hems,fig?.hems||[803,866])
  gl.uniform3fv(uniforms.strandDark,fig?.strands.dark||[.64,.39,.22])
  gl.uniform3fv(uniforms.strandLight,fig?.strands.light||[1,.61,.21])
  gl.uniform1i(uniforms.vault,!!p.vault)
  const expressive=p.knit!=null&&!isNora
  gl.uniform2f(uniforms.apertureDelta,Math.min(7,p.accent?.open||0),Math.min(5,p.accent?.cheek||0))
  gl.uniform3f(uniforms.forehead,expressive?p.brows[0]/5:0,expressive?p.brows[1]/5:0,p.knit||0)
  const {left:eyeL,right:eyeR}=p.eyes
  function eyeRegion(uniform,anchor,eye,x,y){
   if(fig){
    // Augen liegen hier im Rigraum, der Shader rechnet den Maßstab ein.
    if(anchor)[x,y]=anchor
    gl.uniform4f(uniform,x+eye.x/k,y+eye.y/k,fig.eyeSize[0]*eye.width/100,fig.eyeSize[1]*eye.height/100)
    return
   }
   if(anchor){x=anchor[0]*k+ox;y=anchor[1]*k+oy}
   gl.uniform4f(uniform,x+eye.x,y+eye.y,(isNora?26:39)*eye.width/100,(isNora?10:14)*eye.height/100)
  }
  eyeRegion(uniforms.eyeLeft,bindings.f1,eyeL,fig?fig.eyes[0][0]:isNora?202:476,fig?fig.eyes[0][1]:isNora?249:396)
  eyeRegion(uniforms.eyeRight,bindings.f2,eyeR,fig?fig.eyes[1][0]:isNora?308:647,fig?fig.eyes[1][1]:isNora?249:396)
  // Kleine Gegenrotation hält den Blick bei Kopfbewegungen vorn.
  gl.uniform2f(uniforms.gaze,clamp(.24*p.lookX-.65*yaw,-.29,.29),
   clamp(.145*p.lookY-.55*pitch,-.18,.18))
  gl.uniform4f(uniforms.lids,(p.perEye?.[0]??p.blink)*eyeL.strength/100,(p.perEye?.[1]??p.blink)*eyeR.strength/100,
   (fig?fig.slope[0]:.1)+eyeL.slope/100,(fig?fig.slope[1]:-.1)+eyeR.slope/100)
  gl.uniform1i(uniforms.nora,+isNora)
  gl.uniform1i(uniforms.plateCount,stack.length)
  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D,p.vault?vaultMask:fig?m.textures[2]:stack[2]||portraitBase)
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D,isNora?portraitTexture:fig?m.textures[0]:stack[0]||portraitBase)
  gl.activeTexture(gl.TEXTURE0)
  if(isNora){
   nora.transfer({gap,width:noraProfile.samples[0][1]+width,tilt,chin,cheek,corner,round,tissue:p.tissue,jawWeight})
   gl.bindTexture(gl.TEXTURE_2D,noraTexture)
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,photo)
  }else gl.bindTexture(gl.TEXTURE_2D,stack[1]||portraitBase)
  gl.uniform1f(uniforms.chinDelta,isNora?nora.point(255,433)[1]-433:0)
  const ca=Math.cos(roll),sa=Math.sin(roll),cy=Math.cos(yaw),sy=Math.sin(yaw)
  const cp=Math.cos(pitch),sp=Math.sin(pitch)
  const opening=gap*1.72
  // Die Mundwinkel schließen von außen nach innen.
  const rounding=p.purse?clamp(round):0
  // Die Lippenmitte löst sich vor den Flanken. An der geschlossenen
  // Naht fallen beide Kanten auch bei nachlaufendem Gewebe zusammen.
  const lag=p.flank==null?0:clamp((p.flank-gap)/(4+gap),-.55,.45)
  const bulge=p.bulge||0
  const flex=p.flank!=null?clamp(opening/24)*(1-(p.labiodental||0)):0
  // Die Naht selbst folgt dem Laut. Den Unterschied zur trägeren Haut
  // begrenzen, damit kein zweiter Knick neben der Lippe entsteht.
  const trail=p.tissue?clamp(p.tissue.gap-gap,-4,4)*1.72*cheek:0
  // Nur die Ruhekorrektur legt die Knochenform fest. Animierte Griffe
  // wirken auf die Haut, nie auf die Länge der beiden Kieferäste.
  const hinge=(id,i)=>(bindings[id]||hinges[i]).map((x,j)=>x+(changes[id]?.[j]||0)/k)
  const [left,leftY]=hinge('f0',0),[right,rightY]=hinge('f3',1)
  const rig=skullRig(p,neckX,neckY,left,leftY,right,rightY)
  const lipStretch=Math.max(0,opening-rig.toothDrop)
  // F und W. Die Unterlippe trifft die Schneidekante von vorn.
  // Den gemeinsamen Lippenzug korrigieren, der Spalt bleibt erhalten.
  const lowerCenter=574+.42*rig.toothDrop+.56*opening
  const lipContact=(p.labiodental||0)*clamp(rig.teeth[0][1]-1.2-lowerCenter,-8,0)
  const bones=isNora?null:rig
  render.bones=bones
  gl.uniform1i(uniforms.leather,!!p.leather)
  gl.uniform1i(uniforms.overall,!!fig?.overall)
  if(fig?.overall){
   const {dx,dy,widen,tilt}=rig.torso
   gl.uniform4f(uniforms.chest,dx*k,dy*k,widen*k,tilt*k)
  }
  if(p.leather){
   gl.uniform4fv(uniforms.shoulderL,p.leather[0])
   gl.uniform4fv(uniforms.shoulderR,p.leather[1])
  }
  gl.uniform1f(uniforms.jawSide,rig.motion[0])
  if(bones){
   const mid=bones.neck[1]
   gl.uniform2f(uniforms.neckMotion,mid[0]-neckX-bones.torso.dx+64*sy,mid[1]-neckY-bones.torso.dy+46*sp)
  }
  render.cheekShift=bones&&!p.v2?m.skin(p,bones,p.regulate):null
  const [px,py,pz]=bones?.pivot||[neckX,neckY,0]
  const [topX,topY,tz]=bones?.top||[px,py,pz]
  // Nur die lokale Rotation auf den Kopf anwenden. Die Translation des
  // Brustkorbs kommt einmal über rigOffset auf Haut und Körperplatte.
  const tx=topX-(bones?.torso.dx||0),ty=topY-(bones?.torso.dy||0)
  // Ein Foto besitzt keine verdeckten Seitenflächen. Drehen und Nicken
  // am selben Punkt des Schädels ablesen, dann das gesamte Porträt um
  // diesen Punkt neigen. Nur im Relief jeden Punkt in 3D projizieren.
  const [centerX,centerY]=rig.head([px,py,104])
  const photoX=centerX-ca*px+sa*py,photoY=centerY-sa*px-ca*py
  const localX=photoX-rig.torso.dx,localY=photoY-rig.torso.dy
  gl.uniform4f(uniforms.photoPose,ca,sa,photoX,photoY)
  function deform(v){
   const x=v.u-562,y=v.localY,free=1-v.jaw
   v.tx=v.rx;v.ty=v.ry;v.tz=v.z*curve/100
   if(v.glide)rig.rotateJaw(v,v.jaw,v.glide)
   let dz=0
   if(!isNora&&Math.abs(x)<235&&Math.abs(y)<310){
    const radius=Math.hypot(x/86,y/58)
    const lips=smooth((1.82-radius)/1.01)
    // Die Kontur läuft mit waagerechter Tangente in beide Mundwinkel.
    // Sonst knickt der Zug der Unterlippe dort auf einer Kantenreihe ab.
    const center=1-smooth(Math.abs(x)/(74*(1-.52*rounding)))
    // Beim Öffnen spannt sich die Unterlippe zu einem breiteren Bogen.
    // Die Oberlippe hebt sich neben ihrer Mitte etwas stärker an.
    const aperture=center*(1+(lag+.46*flex)*(1-center))
    if(flex){
     const peak=smooth(1-Math.abs(Math.abs(x)-17)/17)
     v.ty-=free*1.6*flex*peak*center*smooth(1-Math.abs(y)/35)
    }
    const lower=y>0||y===0&&v.side>0
    // Einseitiger Zug über der Eckzahnregion. Die Mundmitte, der
    // Verschluss und die starre Zahnreihe bleiben davon unabhängig.
    if(!lower&&p.snarl){
     const curl=smooth(1-Math.hypot((x+32)/32,y/47))
     v.ty-=free*7*p.snarl*curl*aperture
    }
    dz=free*(round*lips*9+v.skinZ)
    if(bulge){
     // Innendruck wölbt beide Lippen vor. Im Porträt wird das Lippenrot
     // dicker. Die Naht verschiebt sich gemeinsam, die Zähne bleiben starr.
     const push=bulge*free*smooth(1-Math.hypot(x/76,y/44))
     dz+=push*11
     v.ty+=push*(6*clamp(y/10,-1,1)-1.4)
    }
    // Die geschlossene Mundpartie darf dem Kiefer als Ganzes folgen.
    // Beide Lippen erhalten denselben Versatz, der Spalt bleibt unverändert.
    const carry=smooth((2.12-radius)/1.21)
    const tissue=1-.5*carry
    // Die Zähne führen den gemeinsamen Zug. Was über ihren Weg
    // hinausgeht, übernehmen die Lippen bis zu den Mundwinkeln.
    const follow=(.42*rig.toothDrop+.22*(lipStretch*(1-aperture)-opening*aperture))*carry
    v.tx+=smooth(free)*(x*(width/88-.085*round)*lips+tissue*v.skinX+.55*rig.motion[0]*carry)
    const lift=opening+trail*smooth((Math.abs(y)-8)/32)
    const lipY=lift*aperture*(lower ? .78 : -.22*smooth(1-Math.abs(y)/50))
    // Bei Öffnung trennt sich die Unterlippe auch in der Tiefe von
    // der Oberlippe. Am Kontakt nutzen beide dieselbe Zugrichtung.
    if(v.glide&&aperture){
     const split=smooth(opening/24)*aperture
     if(lower)v.tz+=(1-v.glide)*rig.toothDepth*split
     else v.tz+=(v.z*curve/100-v.tz)*split
    }
    if(lipContact)v.ty+=free*lipContact*smooth(1-Math.hypot(x/55,y/32))
    v.ty+=free*(lipY+follow+tissue*v.skinY+lips*(tilt*x/46-corner*1.4*Math.abs(x)/74))
   }
   const spread=v.auricle*(v.left?earLeft:earRight)/100
   v.tx+=spread*(v.left?-21:21)
   v.tz+=(spread*22+dz)*curve/100
  }
  function project(v){
   if(bones){
    const {carry,spread}=v.torso,{dx,dy,widen,tilt}=bones.torso
    v.rigX=(carry*dx+(1-v.mask)*spread*widen)*k
    v.rigY=(carry*dy+(1-v.mask)*spread*tilt)*k
   }else v.rigX=v.rigY=0
   v.neckFreedom=1
   if(!depth){
    const dz=p.parallax?(v.relief||0)*.62:0
    const x=localX+ca*v.tx-sa*v.ty+(dz?dz*p.parallax.yaw:0)
    const y=localY+sa*v.tx+ca*v.ty+(dz?dz*p.parallax.pitch:0)
    v.x=(v.tx+v.mask*(x-v.tx))*k+ox
    v.y=(v.ty+v.mask*(y-v.ty))*k+oy
    v.depth=0
    return
   }
   const z=v.tz,dx=v.tx-px,dy=v.ty-py
   const a=dx*cy+(z-pz)*sy,d=(z-pz)*cy-dx*sy
   const b=dy*cp+d*sp
   v.depth=z+v.mask*(tz+d*cp-dy*sp-z)
   v.x=(v.tx+v.mask*(tx+ca*a-sa*b-v.tx))*k+ox
   v.y=(v.ty+v.mask*(ty+sa*a+ca*b-v.ty))*k+oy
  }
  // Nur bei Änderung des Rigs die Nachbarschaft der Werkzeuge neu suchen.
  const signature=JSON.stringify(p.nodes)
  if(m.signature!==signature){
   m.signature=signature
   m.effects=rigWeights(m,p.nodes)
  }
  const drivers={chin:p.sourceAngle/.39,roll:roll/.105,yaw:yaw/.21,pitch:pitch/.21,blink:p.blink}
  const angles=[]
  function rotation(i){
   if(i==null||p.nodes[i].kind==='pin')return 0
   const {kind,driver,angle,parent}=p.nodes[i]
   return angles[i]??=rotation(parent)+(kind==='joint'?drivers[driver]*angle*Math.PI/180:0)
  }
  const place=([x,y,z])=>[x*k+ox,y*k+oy,z]
  const torsoPoints=bones?[...bones.shoulders,bones.neck[0],bones.sternum].map(place):[]
  function dockShift(id){
   const h=controlsById.get(id)
   if(!h)return
   const [u,v]=bindings[id]||locationOf(h,isNora)
   if(!id.startsWith('body')&&id!=='neck'){
    if(bindings[id])return projected(m,[u,v],true)
    return at(locationOf(h,isNora),true)
   }
   const source=id==='neck'?(bones?place(bones.neck[1]):[neckX*k+ox,neckY*k+oy]):torsoPoints[+id[4]]
   if(source)return [source[0]-u*k-ox,source[1]-v*k-oy]
  }
  function applyTools(){
   // Erst alle Quellen am unveränderten Rig ablesen. Ein Ast darf weder
   // seine eigene Quelle treiben noch die Bewegung zweimal addieren.
   if(!p.editing&&p.nodes.some(node=>node.dock)){
    const shifts=p.nodes.map(n=>n.dock&&dockShift(n.dock))
    const offsets=new Map()
    shifts.forEach((delta,index)=>{
     if(!delta)return
     const limit=p.nodes[index].radius*.32
     for(const {v,weight} of m.effects(index)){
      let offset=offsets.get(v)
      if(!offset)offsets.set(v,offset={weight:0,x:0,y:0})
      const x=delta[0]-(v.x+v.rigX-v.s*w),y=delta[1]-(v.y+v.rigY-v.t*h)
      const gain=(1-v.jaw)*weight*Math.min(1,limit/(Math.hypot(x,y)||1))
      offset.weight+=weight
      offset.x+=gain*x
      offset.y+=gain*y
     }
    })
    for(const [v,{x,y,weight}] of offsets){
     const total=Math.max(1,weight)
     v.rigX+=x/total
     v.rigY+=y/total
    }
   }
   p.nodes.forEach(({kind,parent},index)=>{
    if(kind!=='joint')return
    // Der Vorgänger hat das Segment bereits gedreht. Nur die zusätzliche
    // Drehung im mitbewegten Koordinatensystem auf die Haut addieren.
    const a=rotation(index),base=rotation(parent)
    if(a===base)return
    const c=Math.cos(a)-Math.cos(base),s=Math.sin(a)-Math.sin(base)
    for(const {v,x,y,weight} of m.effects(index)){
     const skin=weight*(1-v.jaw)
     v.rigX+=skin*(c*x-s*y)
     v.rigY+=skin*(s*x+c*y)
    }
   })
   p.nodes.forEach(({kind,dock},index)=>{
    if(kind!=='pin'||dock)return
    for(const {v,weight:influence} of m.effects(index)){
     const weight=influence*(1-v.jaw)
     v.neckFreedom*=1-weight
     v.rigX*=1-weight
     v.rigY*=1-weight
     v.x+=weight*(v.s*w-v.x)
     v.y+=weight*(v.t*h-v.y)
    }
   })
  }
  const begin=p.v2?performance.now():0
  if(p.v2){
   m.skinV2??=createSkinV2(m,smooth)
   render.cheekShift=m.skinV2(p,rig)
  }else for(const v of m.vertices)deform(v)
  // Erst lokale Ziele begrenzen, dann Spannungen zur festen Grenze
  // verteilen. Manuelle Griffkorrekturen behalten ihren eigenen Radius.
  for(const v of m.vertices){
   if(v.brow){
    const browFade=1-(p.accent?.strength||0)*smooth((v.fv-359)/25)
    v.ty-=v.brow*(brow*(p.quiet&&v.u>562?.32:1)+browFade*(p.brows?.[v.left?0:1]||0))
   }
   if(p.accent&&v.fv>250&&v.fv<420){
    const a=p.accent,ax=Math.abs(v.u-562)
    const inner=bell((ax-47)/37,(v.fv-341)/36)
    const outer=bell((ax-116)/36,(v.fv-342)/32)
    const arch=(a.inner*inner+a.outer*outer)*smooth((v.fv-250)/35)
    v.ty-=arch*smooth((384-v.fv)/26)
   }
   if(expressive&&v.fv>205&&v.fv<384&&Math.abs(v.u-562)<148){
    const dx=v.u-562,ax=Math.abs(dx)
    const lift=p.brows[0]+(p.brows[1]-p.brows[0])*smooth((dx+36)/72)
    const front=smooth((v.fv-205)/84)*smooth((359-v.fv)/55)*smooth((148-ax)/55)
    const pinch=bell((ax-32)/28,(v.fv-345)/33)*smooth((384-v.fv)/22)
    v.ty-=lift*front*(.89+.15*Math.sin(.24*v.fv+.012*dx))
    v.tx-=dx/38*pinch*4.3*p.knit
    v.ty+=pinch*2.35*p.knit
    v.tz+=(front*lift*.5+pinch*p.knit*3)*curve/100
   }
   // Mundwinkel und Wangenheber teilen den Zug. Beide Lippenkanten
   // werden am selben Ort gleich stark versetzt, die Mitte bleibt frei.
   if(p.smirk&&v.pads){
    const x=Math.abs(v.u-562)
    const lift=p.smirk*(v.left?1:.24)*smooth(x/64)
    const corner=bell((x-68)/39,v.localY/42)
    v.tx+=(v.left?-1:1)*.52*lift*corner
    v.ty-=lift*(corner+.56*v.pads.low+.38*v.pads.high)
   }
   if(p.mouthAct&&v.pads){
    // Gleicher Versatz beider Nahtknoten. Druck betrifft die Dicke
    // des Lippenrots, die Schließlinie und Zahnposition bleiben frei.
    const [left,right,spread,press,cheekPull]=p.mouthAct
    const x=Math.abs(v.u-562),y=v.localY,side=v.left?-1:1
    const lift=v.left?left:right
    const corner=smooth(x/73)*bell((x-72)/66,y/61)
    const lip=smooth((81-x)/36)*bell(0,y/27)
    const {low,high,nose,chin}=v.pads
    v.tx+=side*spread*(corner+.36*low)
    v.ty-=lift*(corner+.32*low)+cheekPull*(high+.45*low+.28*nose)
    v.ty-=press*(clamp(y/12,-1,1)*lip+chin*.82)
    v.tz+=(cheekPull*high*.7-spread*lip*.35)*curve/100
   }
   if(isNora||v.jaw===1||v.mouth===1||v.localY< -154||Math.abs(v.u-562)>235)continue
   const spread=v.auricle*(v.left?earLeft:earRight)/100
   const x=v.rx+spread*(v.left?-21:21),z=(v.z+spread*22)*curve/100
   v.tx=x+v.mouth*(v.tx-x)
   v.ty=v.ry+v.mouth*(v.ty-v.ry)
   v.tz=z+v.mouth*(v.tz-z)
  }
  // Nasenflügel reagieren auf den einströmenden Luftzug, die beiden
  // Halsseiten tragen die Hebung des Brustkorbs. Mundnaht bleibt frei.
  if(p.breath!=null&&p.torso)for(const v of m.vertices){
   const nose=(v.pads?.nose||0)*p.air*p.torso
   const neck=v.throat*p.torso*(.68*p.breath+.32*p.air)
   if(!nose&&!neck)continue
   v.tx+=(v.left?-1:1)*(2.2*nose+1.3*neck)
   v.ty-=.85*nose+2.2*neck
   v.tz+=(1.1*nose+1.5*neck)*curve/100
  }
  if(p.ripple)for(const v of m.vertices){
   if(!v.pads)continue
   const {low,high,nose,chin}=v.pads
   const [a,b,c]=p.ripple
   const lateral=v.left?-1:1
   const tug=low*a+.72*high*b
   v.tx+=lateral*(2.5*tug+1.5*nose*b)
   v.ty+=3.8*tug-1.6*nose*b-3.2*chin*c
   v.tz+=(3*tug+1.8*chin*c)*curve/100
  }
  if(p.v2){
   if(!p.editing&&p.v2.mode!=='rig'){
    m.surfaceV2??=cheekSurface(m,true)
    m.surfaceV2.arap(curve,m.warp)
   }
   p.v2.ms=performance.now()-begin
  }else if(!p.editing&&p.limitStretch!==false)m.surface.relax(curve,m.warp)
  // Auch das letzte Dreieck am Mundwinkel muss an der korrigierten
  // Naht enden. Der Innenraum besitzt dafür zwei Kopien der Lippen.
  if(m.cut>=0)for(let j=0;j<2*m.cols;j++){
   const lip=m.vertices[m.cut*m.cols+j],inside=m.vertices[m.vertices.length-2*m.cols+j]
   inside.tx=lip.tx;inside.ty=lip.ty;inside.tz=lip.tz
  }
  for(const [v,a] of m.warp){
   const drive=amount*(1-v.jaw)
   v.tx+=drive*a[2]/k
   v.ty+=drive*a[3]/k
  }
  if(p.hair&&fig?.hair.tufts){
   for(const {point:v,mode,weight} of m.locks){
    const a=p.hair[mode]??p.hair[mode%2]
    v.tx+=a.x*weight
    v.ty+=a.y*weight
    v.tz+=a.z*weight*curve/100
   }
  }else if(p.hair&&fig){
   for(const {point:v,side,loose,crest,bang} of m.locks){
    const a=p.hair[side],b=p.hair[2],c=p.hair[3]
    v.tx+=a.x*loose+b.x*bang+c.x*crest
    v.ty+=a.y*loose+b.y*bang+c.y*crest
    v.tz+=(a.z*loose+b.z*bang+c.z*crest)*curve/100
   }
  }else if(p.hair&&!stack.length){
   for(const {point:v,side,loose,bang,crest} of locks){
    const a=p.hair[side],b=p.hair[2],c=p.hair[3]
    if(p.fineHair){
     const earGuard=1-smooth((v.v-350)/32)*(1-smooth((v.v-476)/32))*
      (1-smooth((Math.abs(v.u-557)-256)/20))
     const short=p.hair[6+side]
     const fringe=loose*earGuard*.56*smooth((454-v.v)/160)
     const flow=loose*earGuard*smooth((512-v.v)/90)-fringe
     v.tx+=a.x*flow+short.x*fringe+b.x*bang+c.x*crest
     v.ty+=a.y*flow+short.y*fringe+b.y*bang+c.y*crest
     v.tz+=(a.z*flow+short.z*fringe+b.z*bang+c.z*crest)*curve/100
     continue
    }
    v.tx+=a.x*loose+b.x*bang+c.x*crest
    v.ty+=a.y*loose+b.y*bang+c.y*crest
    v.tz+=(a.z*loose+b.z*bang+c.z*crest)*curve/100
   }
  }
  if(p.fineHair&&!fig&&!stack.length)for(const {point:v,mode,w} of nape){
   const a=p.hair[mode]
   v.tx+=a.x*w
   v.ty+=a.y*w
   v.tz+=a.z*w*curve/100
  }
  render.strain=layers.strain||p.v2?.map?m.surface.measure(curve,m.warp):null
  for(const v of m.vertices)project(v)
  applyTools()
  // Erst nach den Verformungen die unabhängige Inspektionskamera anwenden.
  const scale=depth?(fig?1.55/k:isNora?1.04:1.55):1
  render.cameraScale=scale
  const ay=orbit*Math.PI/180,ax=elevation*Math.PI/180
  const co=Math.cos(ay),so=Math.sin(ay),ce=Math.cos(ax),se=Math.sin(ax)
  function inspect(v){
   const x=v.x-561*k-ox,y=v.y-390*k-oy,z=(v.depth-128*curve/100)*k
   const d=z*co-x*so
   v.x=w/2+scale*(x*co+z*so)
   v.y=h/2+scale*(y*ce+d*se)
   v.depth=scale*(d*ce-y*se)
  }
  function reference(x,y,z){
   const v={x,y,depth:z}
   inspect(v)
   return [v.x,v.y]
  }
  const headPoint=([x,y,z])=>depth?reference(...place(rig.head([x,y,z]))):
   [(photoX+ca*x-sa*y)*k+ox,(photoY+sa*x+ca*y)*k+oy]
  const fixed=bones&&!p.vault&&!p.legacyTeeth
  gl.uniform1i(uniforms.fixedTeeth,!!fixed)
  if(fixed){
   // Inverse der orthographischen Projektion. Ein Basisvektor ist 16 px
   // lang. Vom Mundnetz wird nur die sichtbare Fläche rasterisiert.
   for(const [j,plane] of rig.dentalPlanes.entries()){
    const [[x,y],[a,b],[c,d]]=plane.map(headPoint)
    const det=(a-x)*(d-y)-(b-y)*(c-x)
    const k=Math.abs(det)<.01?0:16/det
    const xx=(d-y)*k,xy=(x-c)*k,yx=(y-b)*k,yy=(a-x)*k
    gl.uniformMatrix3fv(j?uniforms.lowerRow:uniforms.upperRow,false,
     [xx,yx,0,xy,yy,0,-x*xx-y*xy,-x*yx-y*yy,1])
   }
  }
  let i=0
  for(const v of m.vertices){
   if(v.rigX||v.rigY){
    // Am Bildrand weich auslaufen, damit keine offenen Dreiecke entstehen.
    const fade=Math.max(v.mask,smooth(Math.min(v.s*w,(1-v.s)*w,v.t*h,(1-v.t)*h)/(64*k)))
    v.rigX*=fade;v.rigY*=fade
    v.x+=v.rigX;v.y+=v.rigY
   }
   if(depth)inspect(v)
   stream[i++]=v.x/w;stream[i++]=v.y/h
   stream[i++]=v.s;stream[i++]=v.t
   stream[i++]=(v.u-562)/74;stream[i++]=v.oral
   stream[i++]=v.depth;stream[i++]=v.edge
   stream[i++]=v.rigX;stream[i++]=v.rigY
   stream[i++]=v.neckFreedom
   stream[i++]=v.strain||0
   stream[i++]=p.v2?.map?v.binding||0:v.jaw===1?1:0
   stream[i++]=v.tx-562
  }
  gl.bufferData(gl.ARRAY_BUFFER,stream,gl.DYNAMIC_DRAW)
  gl.uniform1f(aperture,opening)
  gl.uniform1f(purse,rounding)
  gl.drawElements(gl.TRIANGLES,m.indices.length,gl.UNSIGNED_SHORT,0)
  if(p.hair&&!stack.length&&!depth)(fig?m.strands:p.fineHair?fineStrands:flyaways)(p,xy=>projected(m,xy),buffer)
  pen.clearRect(0,0,w,h)
  render.targets=[]
  render.radiusGrip=null
  if(!p.showRig&&!Object.values(layers).some(Boolean))return
  // Für Nora zuerst die realen Positionen aus ihrem eigenen 65×65-Netz abfragen.
  function at([u,v,side],delta=false){
   let x=u*k+ox,y=v*k+oy
   if(isNora)[x,y]=nora.point(x,y)
   const col=nearest(m.xs,x)
   let row=nearest(m.ys,y)
   if(!isNora&&side)row=m.cut+(side>0?1:0)
   const best=m.vertices[row*m.cols+col]
   // Die Lippennaht ist bereits im Ruhebild gekrümmt. Nur den Weg
   // gegenüber der Textur übernehmen, sonst zieht der Mund schon in Ruhe.
   if(delta)return [
    (best.x+best.rigX-best.s*w)+(x-(u*k+ox)),
    (best.y+best.rigY-best.t*h)+(y-(v*k+oy))
   ]
   if(!isNora&&side)y=best.t*h
   const dx=x-best.s*w,dy=y-best.t*h
   return depth?[best.x+dx*scale*co,best.y+scale*(dy*ce-dx*so*se)]:[best.x+dx,best.y+dy]
  }
  function grip(id,fallback){
   return bindings[id]?projected(m,bindings[id]):at(fallback)
  }
  const position=h=>h.id==='neck'?pivot:grip(h.id,locationOf(h,isNora))
  pen.lineJoin=pen.lineCap='round'
  function path(points,color,size){
   pen.beginPath()
   for(const [x,y] of points)pen.lineTo(x,y)
   pen.strokeStyle=color;pen.lineWidth=k*size;pen.stroke()
  }
  function dot([x,y],color,r=5){
   pen.beginPath();pen.arc(x,y,r*k,0,Math.PI*2)
   pen.fillStyle=color;pen.fill()
   pen.strokeStyle='#151712';pen.lineWidth=1.6*k;pen.stroke()
  }
  const custom=p.showRig&&p.mode==='custom'&&!depth
  const faceEdit=p.showRig&&(p.mode==='face'||custom)
  const gridEdit=p.showRig&&(p.mode==='grid'||custom&&(p.keepGrid||layers.net))
  const camera=([x,y,z])=>depth?reference(x,y,z):[x,y]
  const pivot=depth&&p.placing?grip('neck',[561,691]):
   bones?camera(place(bones.neck[1])):camera([neckX*k+ox,neckY*k+oy,0])
  function register(handle,[x,y]){
   const {id,label}=handle
   render.targets.push({id,label,x,y})
  }
  function target(handle,pos,color,r){
   const {id}=handle
   const [x,y]=pos
   register(handle,pos)
   const selected=p.selected===id
   if(selected){
    pen.beginPath();pen.arc(x,y,(r+6)*k,0,Math.PI*2)
    pen.strokeStyle='#fff';pen.lineWidth=2*k;pen.stroke()
   }
   dot(pos,selected?'#fff':bindings[id]?'#ffb347':changes[id]?'#ff9572':color,r)
  }
  if(layers.net||layers.flow||gridEdit){
   const drawn=new Map()
   for(const handle of lattice){
    const [x,y]=handle.point
    const [u,v]=bindings[handle.id]||handle.point
    const basis=m.vertices[nearest(m.ys,v*k+oy)*m.cols+nearest(m.xs,u*k+ox)]
    if(depth&&basis.edge<0)continue
    const q=grip(handle.id,handle.point)
    const start=depth?reference(u*k+ox,v*k+oy,basis.z*curve/100):[u*k+ox,v*k+oy]
    const moved=Math.hypot(start[0]-q[0],start[1]-q[1])>1.3*k
    if(layers.net||gridEdit){
     if(!bindings[handle.id])for(const key of [y*1000+x-24,(y-24)*1000+x]){
      if(drawn.has(key))path([drawn.get(key),q],'#a2fff897',1.45)
     }
     if(!bindings[handle.id])drawn.set(y*1000+x,q)
    }
    if(layers.flow&&moved){
     path([start,q],'#ffd464',2.4);dot(q,'#ffb34e',3.6)
    }
    if(gridEdit)target(handle,q,'#82dece',4.4)
    else if(!p.showRig&& (layers.net||moved))register(handle,q)
   }
  }
  const root=bones?[...bones.shoulders,bones.neck[0]].map(q=>camera(place(q))):restShoulders.map(([x,y])=>[x*k+ox,y*k+oy])
  if(!depth&&(layers.rig||faceEdit)){
   path([root[0],root[2],root[1]],'#fbe5b9',4)
   if(bones)path([root[2],camera(place(bones.sternum))],'#fbe5b9',4)
   for(const q of root)dot(q,'#ffce67',10)
   if(bones){
    dot(camera(place(bones.sternum)),'#ffce67',10)
    if(faceEdit)torsoGrips.forEach((handle,i)=>register(handle,camera(torsoPoints[i])))
   }
  }
  if(layers.rig&&bones){
   const project=headPoint
   const mint='#96f6da'
   const neckLine=bones.neck.map(q=>camera(place(q)))
   neckLine[2]=project(bones.pivot)
   path(neckLine,'#102321bb',15)
   path(neckLine,mint,5)
   for(const pos of neckLine)dot(pos,mint,9)
   for(let axis=0;axis<3;axis++){
    const ring=Array.from({length:81},(_,i)=>{
     const x=Math.cos(i*Math.PI/40),y=Math.sin(i*Math.PI/40)
     return project([561+(axis===1?0:196*x),370+(axis===2?0:239*y),
      20+(axis===0?0:182*(axis===1?x:y))])
    })
    path(ring,'#97ffdf99',3)
   }
   for(const [x,y] of [[left,leftY],[right,rightY]]){
    const hinge=project([x,y,bones.hingeZ])
    path([hinge,neckLine[2]],mint,4)
    dot(hinge,mint,11)
   }
  }
  if(layers.rig||faceEdit){
   const gold='#ffac64'
   function jawPoint(point){
    if(bones)return headPoint(point)
    const [tx,ty,tz]=point,v={tx,ty,tz,mask:1}
    project(v)
    return camera([v.x,v.y,v.depth])
   }
   const jaw=rig.jaw.map(jawPoint),teeth=rig.teeth.map(jawPoint)
   if(layers.rig&&p.jawSample!=null){
    pen.setLineDash([9*k,8*k])
    path(rig.restJaw.map(jawPoint),'#fff3cfa6',4)
    pen.setLineDash([])
   }
   path(jaw,'#321b118c',11)
   path(jaw,gold,6)
   path([jaw[2],teeth[1]],gold,4)
   for(const pt of jaw)dot(pt,gold,7)
   dot(teeth[0],'#96f6da',6);dot(teeth[1],gold,6)
  }
  if(faceEdit||layers.rig&&!bones){
   const head=grip('head',skull)
   path([...(depth?[]:[root[2]]),pivot,head,at([561,220])],'#fbe5b9',4)
   path([at([405,418]),head,at([717,418])],'#a7f2ce',4)
   path([head,grip('f4',[568,481])],'#ff966b',5)
   for(const q of [head,pivot])dot(q,'#ffce67',10)
  }
  const earPoints=isNora?noraEars:ears
  if(faceEdit||layers.points){
   for(const i of [0,2])path([grip('f'+(14+i),earPoints[i]),grip('f'+(15+i),earPoints[i+1])],'#78d8ff',2.4)
  }
  if(faceEdit){
   for(const h of handles){
    const gold=['head','neck','f0','f3','f9'].includes(h.id)
    target(h,position(h),gold?'#ffce67':ears.includes(h.point)?'#78d8ff':'#acff81',gold?10:9)
   }
   if(!p.editing&&!bindings.f12)dot(at(anchors[13]),'#acff81',7)
  }else{
   if(layers.points){
    for(const h of handles)if(h.id.startsWith('f'))dot(position(h),ears.includes(h.point)?'#78d8ff':'#acff81',7)
    if(!bindings.f12)dot(at(anchors[13]),'#acff81',7)
   }
   if(!p.showRig){
    for(const h of handles){
     if(layers.points&&h.id.startsWith('f')||layers.rig&&['head','neck','f0','f3','f9'].includes(h.id)){
      register(h,position(h))
     }
    }
   }
  }
  if(layers.rig||p.showRig||layers.points){
   const centers=p.nodes.map(node=>p.editing&&!depth?[node.x,node.y]:at([(node.x-ox)/k,(node.y-oy)/k]))
   const link=p.link
   function bone(a,b,color){
    path([a,b],'#101614d9',9)
    path([a,b],color,4)
    const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)
    if(len<54*k)return
    const ux=dx/len*12*k,uy=dy/len*12*k
    const x=a[0]+.58*dx,y=a[1]+.58*dy
    path([[x-ux-.65*uy,y-uy+.65*ux],[x,y],[x-ux+.65*uy,y-uy-.65*ux]],color,4)
   }
   function dockAt(id){
    const h=controlsById.get(id)
    if(!h)return
    if(!id.startsWith('body'))return position(h)
    const q=torsoPoints[+id[4]]
    if(q)return camera(q)
   }
   p.nodes.forEach(({parent,dock},i)=>{
    const anchor=dock&&dockAt(dock)
    if(anchor){
     bone(anchor,centers[i],'#96f6da')
     dot(anchor,'#96f6da',7)
    }
    if(parent!=null)bone(centers[parent],centers[i],custom&&[i,parent].includes(p.chosen)?'#c0f582':'#daeee9')
   })
   if(link){
    pen.setLineDash([12*k,8*k])
    if(link.dock)bone(dockAt(link.dock),centers[link.from],'#96f6da')
    else bone(centers[link.from],centers[link.to]||[link.x,link.y],link.error?'#ff8b89':'#c0f582')
    pen.setLineDash([])
   }
   p.nodes.forEach((node,index)=>{
    const center=centers[index],[x,y]=center
    if(!p.showRig||p.mode!=='grid')render.targets.push({index,x,y})
    const c=node.kind==='pin'?'#ff8b89':node.kind==='joint'?'#70daff':'#c0f582'
    if(index===p.chosen&&p.showRig){
     pen.beginPath();pen.arc(x,y,node.radius,0,Math.PI*2)
     pen.strokeStyle=c;pen.lineWidth=2*k;pen.stroke()
     if(custom&&p.editing){
      const yGrip=y+(y+node.radius+10*k<h?node.radius:-node.radius)
      render.radiusGrip={x,y:yGrip}
      dot([x,yGrip],c,Math.min(10,node.radius/k*.28))
     }
    }
    if(node.kind==='joint'&&!custom){
     const a=rotation(index)
     path([center,[x+.75*node.radius*Math.cos(a),y+.75*node.radius*Math.sin(a)]],c,4)
    }
    const radius=custom?Math.min(18,node.radius/k*.55):12
    if(custom&&(index===p.chosen||index===link?.to))dot(center,link?.error&&index===link.to?'#ff8b89':'white',radius+4)
    dot(center,c,radius)
    pen.fillStyle='#101311';pen.font='bold '+(radius*1.2*k)+'px sans-serif'
    pen.textAlign='center';pen.textBaseline='middle';pen.fillText(index+1,x,y)
   })
  }
  const highlight=p.link?.dock||p.hoverDock
  if(highlight){
   const t=render.targets.find(t=>t.id===highlight)
   if(t){
    pen.beginPath();pen.arc(t.x,t.y,19*k,0,Math.PI*2)
    pen.strokeStyle='#96f6da';pen.lineWidth=4*k;pen.stroke()
   }
  }
  if(!bindings.f12&&((faceEdit&&!p.editing)||(!p.showRig&&layers.points)))register(handles[12],at(anchors[13]))
 }
 render.makeTestSkin=()=>createGhoulSkin({
  indices:models[0].indices,
  vertices:models[0].vertices.map(({u,v,z,oral,localY})=>({u,v,z,oral,localY}))
 })
 return render
}

// Haut V2. Das Kinn dreht starr. Zwischen Oberkiefer, Lippennaht und
// Kinn liegen zwei Gewebestreifen. Ihre Grenzen folgen der Ruhegeometrie.
// Nur die Differenz zwischen Zahnweg und gewünschtem Spalt dehnt die Lippen.
function createSkinV2({vertices},smooth){
 const patch=[]
 for(const v of vertices){
  if(v.oral>=0)continue
  const x=v.u-562,y=v.localY,r=Math.abs(x)
  if(r>235||y< -310||y>220)continue
  const lower=y>0||y===0&&v.side>0
  const side=smooth((r-74)/60)
  const anchor=lower?60-28*side:-(94+48*smooth((r-18)/105))
  const band=Math.min(1,y/anchor)
  const rim=smooth((217-r)/92)*smooth((219-y)/109)
  const seam=(1-band)*rim
  v.binding=(lower?band*rim:0)+(.57+.14*smooth((r-55)/75))*seam
  v.depthV2=rim*smooth((y+156)/175)
  const aperture=1-smooth(r/74)
  const lip=seam*smooth((133-r)/65)
  const muscle=smooth((142-r)/65)*smooth((r-26)/46)*seam
  patch.push({v,x,lip,muscle,split:(lower ? .5 : -.5)*aperture*seam})
 }
 return (p,rig)=>{
  const {curve,earLeft,earRight}=p.shape,k=curve/100
  const mimic=p.v2.mode==='mimic'?p.cheek:0
  const open=p.gap*1.72
  const width=p.width/(155+Math.max(0,p.width)*15)-.035*p.round
  p.v2.count=patch.length
  for(const v of vertices){
   const spread=v.auricle*(v.left?earLeft:earRight)/100
   v.tx=v.rx+spread*(v.left?-21:21)
   v.ty=v.ry
   v.tz=(v.z+spread*22)*k
  }
  let peak=0
  for(const {v,x,lip,muscle,split} of patch){
   if(v.binding||v.depthV2)rig.rotateJaw(v,v.binding,v.depthV2)
   if(v.jaw===1)continue
   const pull=muscle*.55*mimic*(p.tilt*x/70-p.corner)
   peak=Math.max(peak,Math.abs(pull))
   v.tx+=lip*x*width
   v.ty+=split*open+pull
   v.tz+=lip*p.round*5*k
  }
  return peak
 }
}

// Einmal pro Ghoul-Netz anlegen, je Pose vor der Kopfprojektion auswerten.
// skinX/Y/Z sind lokale Porträtpixel vor der starren Kopfdrehung.
// Federstärken und Zugrichtungen sind Modellannahmen. Alle Iterationen
// gehören zum selben Bild, auch nach einem Sprung auf der Zeitachse.
function createGhoulSkin({vertices,indices}){
 const smooth=t=>{
  const u=Math.max(0,Math.min(1,t))
  return u*u*(3-2*u)
 }
 // Faserzüge verlaufen vom Mundwinkel zu festen Ansätzen am
 // Jochbein, an der Seite und am Unterkiefer. Die Gewichtung läuft
 // quer zur Faser weich aus und fällt am Ansatz auf null.
 function fiber(x,y,endX,endY,radius){
  const u=x-74,dx=endX-74
  const t=Math.max(0,Math.min(1,(u*dx+y*endY)/(dx*dx+endY*endY)))
  return (1-smooth(t))*Math.exp(-((u-t*dx)**2+(y-t*endY)**2)/(radius*radius))
 }
 const nodes=[],byPosition=new Map()
 const index=vertices.map(v=>{
  v.skinX=v.skinY=v.skinZ=0
  if(v.oral>=0)return -1
  const side=v.u<562?-1:1
  const x=Math.abs(v.u-562),y=v.localY
  // Starre Grenzen unter dem Auge, an Nase, Ohr und Unterkiefer.
  // Mundnaht und Innenraum bleiben vollständig beim Lippenrig.
  const mask=smooth((x-30)/50)*smooth((205-x)/60)*
   smooth((y+154)/68)*smooth((32-y)/46)*
   smooth((Math.hypot(x,1.5*y)-78)/36)
  if(!mask)return -1
  // Das Porträtnetz hat auch außerhalb der Lippen eine doppelte Naht.
  const key=v.u+','+y
  const other=byPosition.get(key)
  if(other!==undefined){
   nodes[other].points.push(v)
   return other
  }
  const i=nodes.length
  byPosition.set(key,i)
  const bell=(a,b)=>Math.exp(-a*a-b*b)
  const lift=fiber(x,y,148,-97,38),lower=fiber(x,y,102,70,34)
  const spread=fiber(x,y,178,-15,48)
  const jaw=bell((x-128)/57,(y+5)/58)
  const target=smooth(1-Math.hypot((x-120)/79,(y+42)/77))
  nodes.push({points:[v],side,mask,lift,lower,spread,jaw,target,neighbors:new Map()})
  return i
 })
 function link(i,j){
  if(i<0||j<0||i===j)return
  const a=nodes[i],b=nodes[j]
  if(a.neighbors.has(j))return
  const p=a.points[0],q=b.points[0]
  const distance=Math.hypot(p.u-q.u,p.v-q.v,p.z-q.z)
  const k=4/distance
  a.neighbors.set(j,k)
  b.neighbors.set(i,k)
 }
 for(let i=0;i<indices.length;i+=3){
  const a=index[indices[i]],b=index[indices[i+1]],c=index[indices[i+2]]
  link(a,b);link(b,c);link(c,a)
 }
 // Kanten nur einmal aufbauen, ohne neue Arrays in der Bildschleife.
 const start=new Uint32Array(nodes.length+1),to=[],weight=[]
 for(const [i,node] of nodes.entries()){
  for(const [j,k] of node.neighbors){
   to.push(j)
   weight.push(k)
  }
  start[i+1]=to.length
  node.neighbors=null
 }
 const vector=()=>new Float64Array(3*nodes.length)
 const drive=vector(),first=vector(),second=vector()
 const strain=new Float64Array(nodes.length)
 let project
 return function solve(p,bones,regulate=true){
  const lab=p.skinLab,begin=lab?performance.now():0
  // Kinn im lokalen Raum, vor der Hals- und Schädelbewegung.
  const [x,y]=bones.jaw[2]
  const gain=p.editing?0:p.cheek
  const muscle=p.tissue??p
  for(let i=0;i<nodes.length;i++){
   const {side,lift,lower,spread,jaw,target,mask}=nodes[i]
   const j=i*3,q=side<0?0:2
   // Seitlicher und vertikaler Zug am Mundwinkel auch bei Lippenschluss.
   const pull=side*p.tilt*74/46-muscle.corner*1.4
   const vertical=(pull<0?lift:lower)*pull
   const dx=spread*side*(muscle.width*.48-muscle.round*3)+jaw*(x-561)*.34
   const dy=vertical*.65+jaw*(y-662)*.19
   const dz=spread*muscle.round*4-vertical*.22
   // Der Export enthält bereits die geschätzte Gesamtbewegung der
   // Wange. Sie ersetzt am Messpunkt den indirekten Zug in x und y.
   const t=p.cheeks?target:0
   drive[j]=dx+t*((p.cheeks?.[q]??dx)-dx)
   drive[j+1]=dy+t*((p.cheeks?.[q+1]??dy)-dy)
   drive[j+2]=dz
   for(let axis=j;axis<j+3;axis++)first[axis]=mask*drive[axis]
  }
  let current=first
  if(lab?.mode==='xpbd'||lab?.mode==='volume'){
   project??=cheekProjection(nodes,start,to,weight)
   project(current,lab.mode==='volume')
  }else{
   // Ein Regler je Hautpunkt schätzt den lokalen Verschiebungsgradienten.
   // Stärker gespannte Nachbarn versteifen die gemeinsame Verbindung.
   strain.fill(0)
   if(regulate)for(let i=0;i<nodes.length;i++){
    const a=3*i
    for(let e=start[i];e<start[i+1];e++){
     const j=to[e],k=weight[e]
     const b=3*j,dx=first[a]-first[b],dy=first[a+1]-first[b+1],dz=first[a+2]-first[b+2]
     strain[i]=Math.max(strain[i],Math.min(1,k*Math.sqrt(dx*dx+dy*dy+dz*dz)))
    }
   }
   // Iterativer Ausgleich zwischen Zugziel, Schädelbindung und Nachbarn.
   let next=second
   for(let step=0;step<6;step++){
    for(let i=0;i<nodes.length;i++){
     const a=3*i,{mask,target}=nodes[i]
     const w=1+(p.cheeks?6*target:0)
     let sx=w*drive[a],sy=w*drive[a+1],sz=w*drive[a+2],total=w
     for(let e=start[i];e<start[i+1];e++){
      const j=to[e],b=3*j,spring=weight[e]*(1+strain[i]+strain[j])
      sx+=spring*current[b]
      sy+=spring*current[b+1]
      sz+=spring*current[b+2]
      total+=spring
     }
     const scale=mask/total
     next[a]=sx*scale
     next[a+1]=sy*scale
     next[a+2]=sz*scale
    }
    const tmp=current;current=next;next=tmp
   }
  }
  let peak=0
  for(let i=0;i<nodes.length;i++){
   const a=3*i
   peak=Math.max(peak,current[a]**2+current[a+1]**2+current[a+2]**2)
   for(const v of nodes[i].points){
    v.skinX=current[a]*gain
    v.skinY=current[a+1]*gain
    v.skinZ=current[a+2]*gain
   }
  }
  if(lab){
   lab.ms=performance.now()-begin
   lab.count=nodes.length
  }
  return gain*Math.sqrt(peak)
 }
}

// Im lokalen Raum nach Lippen-, Kiefer- und Wangenzug arbeiten.
// Die mittlere Naht hat zwei getrennte Ränder. Außerhalb der Lippen
// bekommen beide Reihen genau dieselbe Korrektur.
function cheekSurface({vertices,indices},v2=false){
 const nodes=[],byPosition=new Map()
 const index=vertices.map(v=>{
  const x=Math.abs(v.u-562),y=v.localY
  if(v.oral>=0||x>186||y< -139||y>104||v.edge<0)return -1
  const key=v.u+','+y
  if(y===0&&x>74){
   if(byPosition.has(key)){
    const i=byPosition.get(key)
    nodes[i].twin=v
    return i
   }
   byPosition.set(key,nodes.length)
  }
  // Unterlid, Lippennaht und Kinnplatte bleiben geführt. Den Zug
  // unter der Unterlippe bis zur Mitte verteilen, auch am Mundwinkel.
  const cheek=x>74||y<0&&x>32&&Math.hypot(x,1.65*y)>60
  const mobile=((v2?y!==0:y>0)||cheek)&&y> -124&&x<174&&v.jaw<1
  nodes.push({v,mobile,twin:null})
  return nodes.length-1
 })
 const edges=[],seen=new Set()
 function link(i,j){
  if(i<0||j<0||i===j)return
  const key=Math.min(i,j)*nodes.length+Math.max(i,j)
  if(seen.has(key))return
  seen.add(key)
  const a=nodes[i],b=nodes[j],p=a.v,q=b.v
  const rigid=p.jaw===1&&q.jaw===1
  if(!rigid&&!a.mobile&&!b.mobile)return
  const planar=(p.u-q.u)**2+(p.v-q.v)**2,height=(p.z-q.z)**2
  const ma=a.mobile?p.mouth:0,mb=b.mobile?q.mouth:0,sum=ma+mb||1
  edges.push({p,q,planar,height,rest:0,wa:ma/sum,wb:mb/sum,
   region:rigid?'chin':p.u<562?'left':'right'})
 }
 for(let i=0;i<indices.length;i+=3){
  const a=index[indices[i]],b=index[indices[i+1]],c=index[indices[i+2]]
  link(a,b);link(b,c);link(c,a)
 }
 const soft=edges.filter(e=>e.wa||e.wb)
 let lastCurve,lastWarp
 function prepare(curve,warp){
  if(curve===lastCurve&&warp===lastWarp)return
  lastCurve=curve;lastWarp=warp
  for(const e of edges){
   const {p,q}=e
   const planar=warp.length?(p.rx-q.rx)**2+(p.ry-q.ry)**2:e.planar
   e.rest=Math.sqrt(planar+e.height*(curve/100)**2)
  }
 }
 // Weiche Schranken, keine Annahme über echte Materialkonstanten.
 // Stauchung eher zulassen als Dehnung. Die Randbedingungen können
 // größere Ausschläge erzwingen, deshalb die Restfehler separat messen.
 function relax(curve,warp){
  prepare(curve,warp)
  // Zuerst auch kleine Spannungen verteilen, dann die größten
  // Restfehler ausgleichen. Reihenfolge je Durchlauf umkehren.
  const passes=v2?12:24
  for(let step=0;step<passes;step++){
   // Kleine Abweichungen länger mitnehmen. Im letzten Drittel
   // Restspitzen abfedern, ohne die Nachbarkante zu überlasten.
   const min=v2 ? .92-.05*(step/passes)**2 : .90-.005*step
   const max=v2 ? 1.06+.09*(step/passes)**2 : 1.04+.16*(step/(passes-1))**2
   const gain=v2 ? .5 : step<16?1:.6
   for(let i=0;i<soft.length;i++){
    const {p,q,rest,wa,wb}=soft[step%2?soft.length-1-i:i]
    const x=q.tx-p.tx,y=q.ty-p.ty,z=q.tz-p.tz
    const length=Math.sqrt(x*x+y*y+z*z)
    if(length<1e-8||length>=min*rest&&length<=max*rest)continue
    const correction=gain*(length-(length<rest?min:max)*rest)/length
    const a=wa*correction,b=wb*correction
    // Im bisherigen Verfahren ausschließlich vorhandenen Querzug abbauen.
    // V2 erlaubt auch die seitliche Korrektur schräger Kanten.
    const extra=x-(q.rx-p.rx),pull=correction*x
    const release=v2?pull:pull*extra>0?Math.sign(extra)*Math.min(Math.abs(extra),Math.abs(pull)):0
    p.tx+=wa*release;p.ty+=a*y;p.tz+=a*z
    q.tx-=wb*release;q.ty-=b*y;q.tz-=b*z
   }
  }
  for(const {v,twin} of nodes)if(twin){
   twin.tx=v.tx;twin.ty=v.ty;twin.tz=v.tz
  }
 }
 function measure(curve,warp){
  prepare(curve,warp)
  const peak={left:0,right:0,chin:0}
  let min=0,max=0
  for(const {v} of nodes)v.strain=0
  for(const {p,q,rest,region} of edges){
   const x=q.tx-p.tx,y=q.ty-p.ty,z=q.tz-p.tz
   if(rest<1e-8)continue
   const value=Math.sqrt(x*x+y*y+z*z)/rest-1
   if(Math.abs(value)>Math.abs(p.strain))p.strain=value
   if(Math.abs(value)>Math.abs(q.strain))q.strain=value
   peak[region]=Math.max(peak[region],Math.abs(value))
   min=Math.min(min,value);max=Math.max(max,value)
  }
  for(const {v,twin} of nodes)if(twin)twin.strain=v.strain
  return {...peak,min,max,edges:edges.length}
 }
 // Lokales ARAP in der Bildebene des Porträts. z bleibt durch das
 // Gelenk bestimmt. Die Doppelreihe außerhalb der Lippen ist ein Knoten.
 let patch
 function arap(curve,warp){
  patch??=createPortraitArap(nodes,soft)
  patch()
  // Auch die Tiefe des Reliefs begrenzen. Die Lippennaht bleibt vorgegeben.
  relax(curve,warp)
 }
 return {relax,measure,arap}
}

function createPortraitArap(nodes,edges){
 const ids=new Map(nodes.map(({v},i)=>[v,i]))
 const graph=nodes.map(()=>[]),weights=nodes.map(()=>[]),total=new Float64Array(nodes.length)
 for(const {p,q} of edges){
  const a=ids.get(p),b=ids.get(q)
  graph[a].push(b);graph[b].push(a)
  // Die Rasterweite wechselt am Rand des Mundes von 4 auf 12 Pixel.
  const w=1/Math.hypot(p.u-q.u,p.v-q.v)
  weights[a].push(w);weights[b].push(w)
  total[a]+=w;total[b]+=w
 }
 const n=nodes.length
 const cos=new Float64Array(n),sin=new Float64Array(n)
 const x=new Float64Array(n),y=new Float64Array(n)
 const bx=new Float64Array(n),by=new Float64Array(n)
 const free=[]
 for(let i=0;i<n;i++){
  const {v,mobile}=nodes[i]
  if(mobile&&v.mouth&&v.binding>0&&v.binding<1&&graph[i].length)free.push(i)
 }
 return ()=>{
  for(let i=0;i<n;i++){
   const {v}=nodes[i]
   x[i]=v.tx-v.rx;y[i]=v.ty-v.ry
  }
  for(let pass=0;pass<2;pass++){
   // Nächste ebene Drehung aus Skalar- und Kreuzprodukt der Kanten.
   for(let i=0;i<n;i++){
    const p=nodes[i].v
    let dot=0,cross=0
    for(let h=0;h<graph[i].length;h++){
     const j=graph[i][h],w=weights[i][h]
     const q=nodes[j].v,dx=p.rx-q.rx,dy=p.ry-q.ry
     const u=dx+x[i]-x[j],v=dy+y[i]-y[j]
     dot+=w*(dx*u+dy*v);cross+=w*(dx*v-dy*u)
    }
    const norm=Math.sqrt(dot*dot+cross*cross)||1
    cos[i]=dot/norm-1;sin[i]=cross/norm
   }
   // Gemittelte Drehungen beider Enden vorgeben, Verschiebungen lösen.
   for(const i of free){
    const p=nodes[i].v
    let u=0,v=0
    for(let h=0;h<graph[i].length;h++){
     const j=graph[i][h],w=weights[i][h]
     const q=nodes[j].v,dx=p.rx-q.rx,dy=p.ry-q.ry
     const c=cos[i]+cos[j],s=sin[i]+sin[j]
     u+=w*(c*dx-s*dy);v+=w*(s*dx+c*dy)
    }
    bx[i]=u*.5;by[i]=v*.5
   }
   for(let step=0;step<3;step++)for(let k=0;k<free.length;k++){
    const i=free[step%2?free.length-1-k:k],list=graph[i]
    let u=bx[i],v=by[i]
    for(let h=0;h<list.length;h++){
     const j=list[h],w=weights[i][h]
     u+=w*x[j];v+=w*y[j]
    }
    x[i]=u/total[i];y[i]=v/total[i]
   }
  }
  for(const i of free){
   const {v,twin}=nodes[i]
   v.tx=v.rx+x[i];v.ty=v.ry+y[i]
   if(twin){twin.tx=v.tx;twin.ty=v.ty}
  }
 }
}

// Quasistatische XPBD-Projektion pro Pose. Kein Verlauf bei Zeitsprüngen.
function cheekProjection(nodes,start,to,weight){
 const rest=new Float64Array(nodes.length*3)
 const mobility=new Float64Array(nodes.length)
 nodes.forEach(({points,mask,target},i)=>{
  const {u,v,z}=points[0]
  rest.set([u,v,z],3*i)
  mobility[i]=mask/(1+4*target)
 })
 const lambda=new Float64Array(to.length)
 const compression=new Float64Array(nodes.length)
 const dt=1/25,alpha=.00032/(dt*dt)
 return (d,volume)=>{
  // Auch im Versuch darf der Längenausgleich allein keine seitliche
  // Muskelaktivität aus einer reinen Kieferöffnung erzeugen.
  const lateral=d.some((v,i)=>i%3===0&&v!==0)
  lambda.fill(0)
  for(let step=0;step<6;step++){
   for(let i=0;i<nodes.length;i++){
    const a=3*i
    for(let e=start[i];e<start[i+1];e++){
     const j=to[e],b=3*j
     if(j<=i)continue
     const x=rest[a]-rest[b]+d[a]-d[b]
     const y=rest[a+1]-rest[b+1]+d[a+1]-d[b+1]
     const z=rest[a+2]-rest[b+2]+d[a+2]-d[b+2]
     const length=Math.sqrt(x*x+y*y+z*z)
     if(length<1e-8)continue
     const delta=(4/weight[e]-length-alpha*lambda[e])/(mobility[i]+mobility[j]+alpha)
     lambda[e]+=delta
     const l=mobility[i]*delta/length,r=mobility[j]*delta/length
     if(lateral){d[a]+=l*x;d[b]-=r*x}
     d[a+1]+=l*y;d[a+2]+=l*z
     d[b+1]-=r*y;d[b+2]-=r*z
    }
   }
  }
  if(!volume)return
  // Mittlere Kantenstauchung als Näherung für Dickenänderung in Porträttiefe.
  for(let i=0;i<nodes.length;i++){
   const a=3*i
   let sum=0
   for(let e=start[i];e<start[i+1];e++){
    const b=3*to[e]
    const x=rest[a]-rest[b]+d[a]-d[b]
    const y=rest[a+1]-rest[b+1]+d[a+1]-d[b+1]
    const z=rest[a+2]-rest[b+2]+d[a+2]-d[b+2]
    sum+=1-Math.sqrt(x*x+y*y+z*z)*weight[e]/4
   }
   compression[i]=nodes[i].mask*Math.max(-3,Math.min(3,36*sum/Math.max(1,start[i+1]-start[i])))
  }
  for(let i=0;i<nodes.length;i++)d[3*i+2]+=compression[i]
 }
}

// Separater Versuch. Maße in Bildpixeln bei 320 px Breite. Jede Zeile
// beschreibt Höhe, linke und rechte Kontur und sagittalen Radius.
// Die Rückhälfte erhält eine neutrale Materialfarbe statt gespiegelter Augen.
function createBust(){
 const canvas=document.createElement('canvas')
 canvas.id='bust'
 canvas.width=1120;canvas.height=1400
 $('#portrait').append(canvas)
 const gl=canvas.getContext('webgl2',{preserveDrawingBuffer:true})
 const program=gl.createProgram()
 function shader(type,src){
  const s=gl.createShader(type)
  gl.shaderSource(s,'#version 300 es\n'+src)
  gl.compileShader(s)
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s))
  gl.attachShader(program,s)
 }
 shader(gl.VERTEX_SHADER,`
 layout(location=0) in vec3 position;
 layout(location=1) in vec3 uv;
 layout(location=2) in vec3 pigment;
 uniform vec2 orbit;
 uniform bool skeleton;
 out vec3 tex;
 out vec3 tint;
 void main(){
  vec2 xz=mat2(orbit.x,-orbit.y,orbit.y,orbit.x)*position.xz;
  gl_Position=vec4(xz.x/164.,(192.-position.y)/205.,-xz.y/320.,1.);
  gl_PointSize=skeleton?10.:3.;
  tex=uv;tint=pigment;
 }`)
 shader(gl.FRAGMENT_SHADER,`
 precision highp float;
 in vec3 tex;
 in vec3 tint;
 uniform sampler2D photo;
 uniform bool guide;
 out vec4 color;
 void main(){
  vec3 c=mix(tint,texture(photo,tex.xy).rgb,tex.z);
  color=vec4(guide?vec3(.39,.97,.81):c,1.);
 }`)
 gl.linkProgram(program)
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
 gl.useProgram(program)
 const orbit=gl.getUniformLocation(program,'orbit'),guide=gl.getUniformLocation(program,'guide')
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
 for(const [i,n,start] of [[0,3,0],[1,3,3],[2,3,6]]){
  gl.enableVertexAttribArray(i)
  gl.vertexAttribPointer(i,n,gl.FLOAT,false,36,start*4)
 }
 const textures=new Map()
 const {sin,cos,PI,exp,sqrt}=Math
 const fade=x=>Math.max(0,Math.min(1,x))
 const blend=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
 const white=[1,1,1],dark=[.09,.025,.023],gold=[1,.72,.24]
 function build(vault){
  const id=vault?'vault':'ghoul'
  if(!textures.has(id)){
   const tex=gl.createTexture()
   gl.bindTexture(gl.TEXTURE_2D,tex)
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,$('#'+id+' img'))
   gl.generateMipmap(gl.TEXTURE_2D)
   textures.set(id,tex)
  }
  gl.bindTexture(gl.TEXTURE_2D,textures.get(id))
  const eye=vault?92:113,mouth=vault?136:164,chin=vault?171:194
  const head=vault?
   [[13,170,182,1],[17,150,194,22],[26,130,202,37],[34,112,204,44],[45,105,212,51],[57,96,215,56],[68,96,216,58],[82,101,214,59],[96,105,211,59],[103,102,215,58],[119,105,213,55],[131,114,205,51],[147,117,201,45],[157,126,194,39],[166,140,183,27],[171,156,164,1]]:
   [[24,148,168,1],[31,128,189,29],[46,104,203,45],[68,91,216,54],[90,85,220,61],[112,89,222,62],[135,98,216,57],[149,112,205,53],[169,119,199,47],[184,130,190,35],[194,155,165,1]]
  const torso=vault?
   [[140,126,196,2],[165,120,200,35],[182,114,205,44],[197,96,224,54],[212,65,257,64],[225,33,285,70],[246,11,308,75],[322,11,308,76],[337,22,295,75]]:
   [[153,127,194,1],[175,110,205,38],[197,84,229,50],[218,64,252,60],[239,26,286,72],[268,13,306,75],[376,14,305,76],[385,27,296,73]]
  const nodes=[],faces=[],lines=[]
  function grid(n,m,point){
   const start=nodes.length
   for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const a=nodes.length,b=a+n+1
    nodes.push(point(i/n,j/m))
    if(i<n&&j<m){
     faces.push(a,a+1,b,b,a+1,b+1)
     lines.push(a,a+1,a,b)
    }
   }
   return start
  }
  const eyeX=vault?[136,181]:[134,185]
  const skin=vault?[.54,.35,.24]:[.34,.19,.12]
  // Getrennte Ringe an Lidern und Lippenschluss. Nur dort können
  // sich zwei gleich positionierte Knoten voneinander lösen.
  function shell(rows,face){
   let lower=rows[0][0]
   for(const upper of face?[eye,mouth,chin]:[rows.at(-1)[0]]){
    grid(face?160:96,Math.ceil((upper-lower)/2),(u,v)=>{
     const y=lower+v*(upper-lower)
     const k=Math.max(1,rows.findIndex(r=>r[0]>=y))
     const a=rows[k-1],b=rows[k]
     const [,l,r,radius]=blend(a,b,(y-a[0])/(b[0]-a[0]))
     const angle=(u-.5)*2*PI,c=cos(angle)
     const x=(l+r)/2+(r-l)/2*sin(angle),dx=x-160
     const nose=face&&c>0?14*exp(-((dx/9)**2+((y-eye-21)/16)**2)):0
     const z=radius*c+nose+(face?0:-27)
     const node={xyz:[dx,y,z],bone:face?'head':'torso',rgb:white,uv:[x/320,y/(vault?350:400)]}
     if(c<.12){
      node.uv.push(fade((c+.22)/.34))
      node.rgb=(face?(y<eye? [ .28,.18,.1 ]:skin):vault?[.08,.17,.35]:[.16,.11,.08]).map(t=>t*(.8+.2*c))
     }
     if(!face){
      node.neck=fade((chin+43-y)/55)*fade((64-Math.abs(dx))/22)
      return node
     }
     node.jaw=fade((y-eye-8)/54)*fade((c+.25)*1.6)
     if(c<=0)return node
     const ex=x-eyeX[+(x>160)]
     const lid=Math.sqrt(Math.max(0,1-(ex/10)**2))*fade(1-Math.abs(y-eye)/9)
     node.lid=lid*(lower===eye?1:-1)
     node.uv[1]+=node.lid*3.4/(vault?350:400)
     const lip=fade(1-(dx/19)**2)*fade(1-Math.abs(y-mouth)/24)
     node.lip=lip
     node.bottom=lower===mouth
     node.jaw*=1-lip
     node.width=dx/19*fade(1-Math.abs(dx)/34)*fade(1-Math.abs(y-mouth)/22)
     return node
    })
    // Die Schleimhaut verbindet die freien Lippenränder mit dem
    // Mundraum, damit seitlich kein Blick durch den Kopf entsteht.
    if(face&&(upper===mouth||lower===mouth)){
     const row=nodes.length-161-(lower===mouth?Math.ceil((upper-lower)/2)*161:0)
     grid(20,1,(u,v)=>{
      const edge=nodes[row+70+Math.round(20*u)]
      const [x,y,z]=edge.xyz
      return {...edge,xyz:[x,y,z-v*24],uv:null,rgb:dark}
     })
    }
    lower=upper
   }
  }
  shell(torso,false)
  shell(head,true)
  function ball(bone,origin,radii,rgb){
   grid(32,16,(u,v)=>{
    const a=2*PI*u,b=PI*v
    const normal=[sin(a)*sin(b),cos(b),cos(a)*sin(b)]
    const xyz=origin.map((o,i)=>o+radii[i]*normal[i])
    return {bone,xyz,rgb:rgb.map(t=>t*(.83+.17*normal[2]-.1*normal[1]))}
   })
  }
  for(const [i,x] of eyeX.entries()){
   const bone='eye'+i,z=vault?35:38
   ball(bone,[x-160,eye,z],[13,12,12],[.84,.77,.68])
   ball(bone,[x-160,eye,z+11.5],[4.6,4.6,1.1],vault?[.16,.27,.31]:[.34,.21,.08])
   ball(bone,[x-160,eye,z+12.4],[2.2,2.2,.6],[.04,.025,.02])
   ball(bone,[x-161,eye-1,z+13],[.65,.65,.3],white)
  }
  const front=vault?34:33
  ball('head',[0,mouth+5,front-10],[23,16,6],dark)
  ball('head',[0,mouth-2,front-6],[16,5,3],[.85,.75,.59])
  ball('jaw',[0,mouth+5,front-8],[14,4,3],[.74,.61,.45])
  ball('tongue',[0,mouth+5,front-4],[13,4,5],[.65,.23,.21])
  const indices=new Uint32Array([...faces,...lines])
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  $('#meshInfo').textContent=nodes.length.toLocaleString('de-DE')+' Punkte · Brustkorb / Hals / Schädel / Kiefer / Augen / Zunge'
  return {vault,eye,eyeX,mouth,chin,nodes,tri:faces.length,edges:lines.length,data:new Float32Array((nodes.length+32)*9)}
 }

 // Koordinaten in Bindepose. Jede Gelenktransformation wird im
 // Elternraum ausgeführt, auch bei den separat geriggten Organen.
 function joint(parent,[cx,cy,cz],yaw=0,pitch=0,roll=0){
  const c=cos(yaw),s=sin(yaw),a=cos(pitch),b=sin(pitch),r=cos(roll),t=sin(roll)
  return ([x,y,z])=>{
   x-=cx;y-=cy;z-=cz
   const X=c*x+s*z,Z=c*z-s*x,Y=a*y+b*Z
   return parent([cx+r*X-t*Y,cy+t*X+r*Y,cz+a*Z-b*y])
  }
 }
 let model
 return p=>{
  if(model?.vault!==p.vault)model=build(p.vault)
  const {eye,eyeX,chin,mouth,data,nodes,tri,edges}=model
  const motion=torsoPose(p)
  const torso=([x,y,z])=>[x+motion.dx*.28,y+motion.dy*.28,z]
  const neck=joint(torso,[0,chin+37,-18],p.yaw*.28,p.pitch*.28,p.roll*.28)
  const head=joint(neck,[0,eye+26,0],p.yaw*.72,p.pitch*.72,p.roll*.72)
  const jaw=joint(head,[0,eye+15,-12],p.jawAngle)
  const tongue=joint(jaw,[0,mouth+7,18],0,-.31*$('#meshTongue').value/100-.04*p.gap/24)
  const bones={torso,neck,head,jaw,tongue}
  eyeX.forEach((x,i)=>{
   bones['eye'+i]=joint(head,[x-160,eye,p.vault?35:38],.24*(p.lookX||0)-.65*p.yaw,.145*(p.lookY||0)-.55*p.pitch)
  })
  let offset=0
  function push([x,y,z],rgb,uv){
   data[offset++]=x;data[offset++]=y;data[offset++]=z
   data[offset++]=uv?uv[0]:0;data[offset++]=uv?uv[1]:0;data[offset++]=uv?(uv[2]??1):0
   data[offset++]=rgb[0];data[offset++]=rgb[1];data[offset++]=rgb[2]
  }
  for(const n of nodes){
   let q=n.xyz
   if(n.lip||n.lid||n.width){
    const [x,y,z]=q
    const gap=n.lip*p.gap*.49
    q=[x+n.width*p.width*.47,y+(n.bottom ? .82 : -.18)*gap+n.lid*3.4*(1-fade(p.blink||0)),z+n.lip*p.round*2]
   }
   let pos=bones[n.bone](q)
   if(n.neck)pos=blend(pos,neck(q),n.neck)
   if(n.jaw)pos=blend(pos,jaw(q),n.jaw)
   push(pos,n.rgb,n.uv)
  }
  const pivot=head([0,eye+15,-12]),tip=jaw([0,chin-4,26])
  function link(a,b,color=gold){push(a,color);push(b,color)}
  link(torso([0,chin+100,-18]),neck([0,chin+37,-18]))
  link(neck([0,chin+37,-18]),pivot)
  link(pivot,head([0,eye-45,0]))
  for(const side of [-1,1]){
   link(torso([0,chin+75,-18]),torso([side*99,chin+65,-18]))
   const hinge=head([side*46,eye+15,-12])
   link(pivot,hinge)
   link(hinge,tip)
   const i=+(side>0)
   link(head([eyeX[i]-160,eye,0]),bones['eye'+i]([eyeX[i]-160,eye,56]),white)
  }
  link(jaw([0,mouth+7,18]),tongue([0,mouth+5,41]),[1,.35,.37])
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW)
  const turn=+$('#meshTurn').value*PI/180
  gl.uniform2f(orbit,cos(turn),sin(turn))
  gl.clearColor(.055,.078,.075,1)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)
  gl.uniform1i(guide,0)
  gl.uniform1i(gl.getUniformLocation(program,'skeleton'),0)
  const style=$('#meshStyle').selectedIndex
  if(style!==2)gl.drawElements(gl.TRIANGLES,tri,gl.UNSIGNED_INT,0)
  if(style){
   gl.uniform1i(guide,1)
   if(style===1)gl.drawArrays(gl.POINTS,0,nodes.length)
   else gl.drawElements(gl.LINES,edges,gl.UNSIGNED_INT,tri*4)
  }
  if($('#meshBones').checked){
   gl.disable(gl.DEPTH_TEST)
   gl.uniform1i(gl.getUniformLocation(program,'skeleton'),1)
   gl.uniform1i(guide,0)
   gl.drawArrays(gl.LINES,nodes.length,offset/9-nodes.length)
   gl.drawArrays(gl.POINTS,nodes.length,offset/9-nodes.length)
  }
 }
}
