// Ein inverses Verschiebungsfeld, genau eine Bildquelle. Erst die horizontale
// Verformung zurückrechnen, dann entlang derselben Quellspalte abtasten.
const liquidRig=(()=>{
 // Generiert mit tiefenprofil.py
 const lipDepth={"weights": [-0.017453, 0.195356, 10.258444], "source": [27.333, 27.133, 26.812, 26.455, 26.173, 25.989, 25.856, 25.71, 25.7, 25.897, 26.348, 26.84, 27.264, 27.538, 27.706, 27.797, 27.839, 27.842, 27.822, 27.78, 27.686, 27.423, 26.888, 26.14, 25.419, 24.953, 24.764, 24.758, 24.849, 25.014, 25.228, 25.463, 25.698, 25.911, 26.067, 26.11, 26.006, 25.626, 24.957, 24.085, 23.432, 23.245, 23.529, 23.972, 24.37, 24.681, 24.893, 24.968, 24.86, 24.635, 24.372, 24.115, 23.902, 23.729, 23.593, 23.448, 23.296, 23.196, 23.175, 23.247, 23.377, 23.556, 23.734, 23.864, 23.933, 23.987, 24.07, 24.19, 24.329, 24.464, 24.581, 24.647, 24.615, 24.366, 23.933, 23.452, 23.22, 23.25, 23.45, 23.656, 23.876, 24.135, 24.435, 24.744, 25.024, 25.245, 25.43, 25.601, 25.801, 26.012, 26.237, 26.446, 26.638, 26.811, 26.955, 27.051, 27.079, 27.018, 26.849, 26.579, 26.222, 25.804, 25.342, 24.906, 24.488, 24.055, 23.583, 23.146, 22.801, 22.698, 22.906, 23.513, 24.203, 24.773, 25.042, 25.125, 25.105, 25.048, 24.979, 24.914, 24.851, 24.788, 24.7, 24.654, 24.535, 24.366, 24.13, 24.13, 24.435, 25.007, 25.601, 26.081, 26.391, 26.582, 26.7, 26.779, 26.802, 26.725, 26.529, 26.232, 25.924, 25.673, 25.525, 25.482, 25.532, 25.636, 25.709, 25.711, 25.598, 25.374, 25.048, 24.665, 24.302, 23.97, 23.719, 23.562, 23.549, 23.644, 23.821, 24.029, 24.266, 24.472, 24.55, 24.364, 23.924, 23.307, 22.641, 21.972, 21.456, 21.244, 21.345, 21.612, 21.934, 22.277, 22.67, 23.0, 23.273, 23.432, 23.528, 23.524, 23.454, 23.369, 23.175, 22.805, 22.278, 21.915, 21.92, 22.272, 22.821, 23.472, 24.14, 24.69, 25.061, 25.366, 25.695, 26.041, 26.296, 26.469, 26.593, 26.724, 26.859, 27.014, 27.194, 27.366, 27.491, 27.534, 27.517, 27.467, 27.403, 27.27, 26.969, 26.382, 25.51, 24.542, 23.757, 23.395, 23.43, 23.71, 24.01, 24.252, 24.393, 24.433, 24.369, 24.29, 24.314, 24.541, 25.008, 25.615, 26.181, 26.519, 26.62, 26.59, 26.539, 26.518, 26.518, 26.523, 26.477, 26.339, 26.087, 25.675, 25.119, 24.624, 24.443, 24.719, 25.174, 25.675, 26.097, 26.555, 26.955, 27.299, 27.566, 27.821, 28.05, 28.246, 28.384, 28.489, 28.565, 28.611, 28.596, 28.494, 28.226, 27.74, 27.049, 26.19, 25.209, 24.237, 23.566, 23.361, 23.516, 23.832, 24.257, 24.849, 25.507, 26.063, 26.374, 26.411, 26.198, 25.771, 25.245, 24.749, 24.432, 24.405, 24.677, 25.17, 25.674, 26.074, 26.389, 26.723, 27.053, 27.238, 27.251, 27.216, 27.28, 27.441, 27.617, 27.731, 27.76, 27.673, 27.377, 26.833, 26.227, 25.864, 25.927, 26.235, 26.575, 26.819, 27.017, 27.215, 27.39, 27.516, 27.569, 27.581, 27.588], "bounds": [21.85, 27.676]};
 const depthView=$('#depthView').getContext('2d')
 const surface=document.createElement('canvas')
 surface.width=540;surface.height=600
 const gl=surface.getContext('webgl2',{alpha:false,antialias:false})
 const strength=$('#strength'), raw=$('#unwarped')
 const limit=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
 const loc={}, profiles=lipProfile.map(p=>new Float32Array(p.slice(2)))
 const cache=new WeakMap()
 const bones=$('#jawMode'), pins=$('#jawPins'), axis=$('#axis'), tip=$('#tip')
 const adjust={width:0,top:0,bottom:0}
 let ready=false
 // Orthografische Projektion einer Drehung um die Verbindung der Gelenke.
 // y nach unten, Tiefe nach vorn. Maße in normalisierten Gesichtspixeln.
 function rotateY(y,z,angle){
  const origin=+axis.value
  return origin+(y-origin)*Math.cos(angle)+z*Math.sin(angle)
 }
 function articulation(height,hinge){
  const angle=limit((height-4)*.41*hinge/100/125,0,.24)
  return {angle,teeth:rotateY(34,125,angle),chin:rotateY(92,116,angle)}
 }
 const field=`
 precision highp float;

 uniform vec4 skull, shape;
 uniform vec2 edge[41];
 uniform float chin;
 uniform vec4 rig; // Stärke, Öffnung, untere Zahnkante, Zungenhub
 uniform float lipShift;
 float aperture(float r,float span){
   float mask=max(0.,1.-r*r);
   return mix(max(0.,span*(1.+shape.w)),rig.y*mask,rig.x);
 }
 uniform vec4 lips, faceMove;

 float spot(vec2 d,float r){
   float v=max(0.,1.-dot(d,d)/(r*r));
   return v*v;
 }

 vec2 source(vec2 q,out float distanceToLip){
   distanceToLip=1e4;
   float mid=shape.x, radius=shape.y;
   float x=q.x-mid, y=q.y;
   if(abs(x)>=121. || y>=169. || y<=-145.)return q;
   if(y<=7.){
     float brow=spot(vec2(abs(q.x)-67.,y+110.),28.);
     float lid=spot(vec2(abs(q.x)-52.,y+76.),19.);
     return q-vec2(0.,faceMove.z*brow+faceMove.w*lid);
   }
   float cheek=spot(vec2(abs(x)-69.,y-28.),41.)*smoothstep(7.,23.,y);
   x-=sign(x)*faceMove.x*cheek;
   y-=faceMove.y*cheek;
   // Seitlich verankert. Die Mitte mit den Schneidezähnen bleibt fast starr.
   float width=smoothstep(7.,28.,y)*(1.-smoothstep(41.,89.,y));
   x-=sign(x)*shape.z*smoothstep(4.,39.,abs(x))*(1.-smoothstep(43.,104.,abs(x)))*width;
   float r=abs(x)/radius;
   float k=clamp(20.+20.*x/radius,0.,40.);
   int i=min(39,int(k));
   vec2 lip=mix(edge[i],edge[i+1],k-float(i));
   float span=lip.y;
   // Mundwinkel und Neigung bewegen beide Lippen gemeinsam.
   float side=smoothstep(.15,1.,r)*(1.-smoothstep(1.,2.3,r));
   float corner=side*(lips.x+sign(x)*lips.y)+lips.z*(1.-smoothstep(0.,1.,r));
   float gap=aperture(r,span);
   float delta=gap-span;
   // Mischpixel am Zahnrand bei Kontakt ebenfalls verdecken.
   // Am Winkel endet das gemessene Profil oft schon im Mundschatten.
   // Den Sicherheitsrand über die letzte Messspalte hinaus auslaufen lassen.
   float closing=mix(smoothstep(.35,1.,-shape.w),1.,rig.x);
   float guard=smoothstep(0.,3.,max(span,edge[20].y));
   float pad=closing*guard*(1.65+2.3*smoothstep(.4,.72,r))*(1.-smoothstep(.78,1.14,r));
   float pivot=lip.x+.15*delta+corner;
   float center=1.-smoothstep(.2,1.,r);
   pivot+=rig.x*center*(30.+.24*rig.y+lipShift-lip.x-.15*delta);
   float hi=pivot-.5*gap, lo=pivot+.5*gap;
   if(r<1.2)distanceToLip=abs(y-pivot)-.5*gap;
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
   // Lokale Texturstreckung außerhalb des Spalts. Kontaktlinie bleibt fest.
   float outer=max(0.,abs(y-pivot)-.5*gap);
   float weight=(1.-smoothstep(.15,1.,r))*(1.-smoothstep(5.,21.,outer));
   dy+=lips.w*sign(y-pivot)*min(outer,6.)*weight*smoothstep(7.,18.,y);
   return vec2(x+mid,y-dy);
 }
 vec2 source(vec2 q){
   float unusedDistance;
   return source(q,unusedDistance);
 }`
 const fragment=field+`
 uniform highp sampler2D video;
 uniform vec2 correction;
 uniform highp sampler2D dental;
 // Getrennte Freistellungen aus Atlasbild 291, in lokalen Schädelkoordinaten.
 vec3 mouth(vec2 q){
   float x=q.x-shape.x, side=abs(x)/41.;
   float u=79.+x;
   // Die fotografische Schneidekante mitsamt ihren Schatten behalten.
   float upper=34.-3.*side*side;
   float lower=rig.z-2.*side*side;
   float tongue=lower-2.-rig.w+7.*side*side;
   vec3 c=mix(vec3(.34,.16,.135),vec3(.52,.245,.21),
              smoothstep(tongue-2.,tongue+2.,q.y));
   float v=q.y-lower;
   vec3 bottom=textureLod(dental,vec2(u,69.+v-2.*side*side)/vec2(176.,112.),0.).rgb;
   c=mix(c,bottom*.93,smoothstep(-2.,1.,v));
   v=q.y-upper;
   vec3 top=textureLod(dental,vec2(u,64.+v-3.*side*side)/vec2(176.,112.),0.).rgb;
   c=mix(c,top*.89,1.-smoothstep(-1.,2.,v));
   return mix(c,vec3(.36,.16,.13),smoothstep(.51,.96,side));
 }
 // Beide Innenkanten aus derselben Aufnahme wie die Zähne holen.
 // Nur die umgebende Haut geht weich in das laufende Video über.
 uniform vec2 templateEdge[41];
 uniform vec3 templateShape;
 vec3 lipSample(vec2 q){
   float u=(q.x-shape.x)/templateShape.y;
   float r=abs(u);
   float k=clamp(20.+20.*u,0.,40.);
   int i=min(39,int(k));
   vec2 ref=mix(templateEdge[i],templateEdge[i+1],k-float(i));
   float side=smoothstep(.15,1.,r);
   float center=30.+lipShift+side*(lips.x+sign(u)*lips.y)
     +(.24*rig.y+lips.z)*(1.-side)+2.*side;
   float h=.5*rig.y*max(0.,1.-u*u);
   float y=q.y-center;
   float d=abs(y)-h;
   if(d<0.)return mouth(q)*(.81+.19*smoothstep(0.,2.5,-d));
   float pad=(1.1+3.4*side)*(1.-smoothstep(.91,1.14,r));
   float v=ref.x+sign(y)*(.5*ref.y+pad+d*(1.-lips.w));
   vec3 skin=textureLod(dental,vec2(88.5+templateShape.z+u*templateShape.x,24.5+v)/vec2(176.,112.),0.).rgb;
   return skin*(1.-.07*(1.-smoothstep(0.,9.,d))-.18*(1.-smoothstep(.78,1.,r))*(1.-smoothstep(0.,1.7,d)));
 }
 out vec4 color;
 void main(){
   vec2 pix=vec2(gl_FragCoord.x,600.-gl_FragCoord.y);
   vec2 a=skull.zw,b=vec2(-a.y,a.x);
   vec2 d=pix-.5-skull.xy;
   vec2 offsetPose=correction*(1.-smoothstep(48.,85.,length(d-33.*b)/length(a)));
   d-=offsetPose;
   vec2 q=vec2(dot(d,a),dot(d,b))/dot(a,a);
   float dist;
   vec2 shift=source(q,dist)-q;
   vec2 size=vec2(textureSize(video,0));
   vec2 base=pix+vec2(0.,60.)-offsetPose;
   // Nur an der Kontaktlinie und den beiden Innenkanten die Pixelabdeckung
   // integrieren. Jede Teilprobe entscheidet separat, welche Lippe sichtbar ist.
   if(abs(dist)*length(a)<1.5 && shape.w!=0. && rig.x<1.){
     vec4 sum=vec4(0.);
     for(int j=0;j<4;j++)for(int i=0;i<4;i++){
       vec2 offset=(vec2(i,j)-1.5)*.25;
       vec2 sub=q+vec2(dot(offset,a),dot(offset,b))/dot(a,a);
       vec2 warp=source(sub)-sub;
       sum+=textureLod(video,(base+offset+warp.x*a+warp.y*b)/size,0.);
     }
     color=sum/16.;
   }else{
     vec2 uv=(base+shift.x*a+shift.y*b)/size;
     color=all(equal(offsetPose,vec2(0.))) && all(equal(shift,vec2(0.))) ? texelFetch(video,ivec2(base),0) : textureLod(video,uv,0.);
   }
   if(rig.x>0.){
     float r=abs(q.x-shape.x)/templateShape.y;
     float outer=abs(q.y-30.-lipShift-.24*rig.y)-.5*rig.y*max(0.,1.-r*r);
     float mask=(1.-smoothstep(.81,1.13,r))*(1.-smoothstep(8.,21.,outer));
     if(mask>0.){
       vec3 sum=vec3(0.);
       for(int j=0;j<3;j++)for(int i=0;i<3;i++){
         vec2 offset=(vec2(i,j)-1.)/3.;
         sum+=lipSample(q+vec2(dot(offset,a),dot(offset,b))/dot(a,a));
       }
       color.rgb=mix(color.rgb,sum/9.,mask*rig.x);
     }
   }
 }`

 function setup(){
  if(!gl)throw Error('WebGL 2 fehlt')
  const program=gl.createProgram()
  for(const [type,src] of [[gl.VERTEX_SHADER,`
   ${field}
   out vec4 samplesXY;
   void main(){
    gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);
    samplesXY=vec4(0.);
    if(gl_VertexID<3)return;
    // Stichproben im Zielbild. Identische Rückabbildung wie im Fragmentshader.
    int n=gl_VertexID-3, j=n/9, i=n%9;
    float u=float(i-4)*.25;
    vec2 p=edge[i*5];
    float gap=aperture(abs(u),p.y);
    vec2 q=vec2(shape.x+u*shape.y,p.x+.15*shape.w*p.y);
    q.y+=rig.x*(1.-smoothstep(.2,1.,abs(u)))*(30.+.24*rig.y+lipShift-q.y);
    if(j<2)q.y+=(j==0?-1.:1.)*(gap*.5+3.);
    else if(j==2)q=vec2(u*88.,29.);
    else if(j==3)q=vec2(u*94.,64.);
    else if(j==4)q=vec2(u*85.,95.);
    else if(j==5)q=vec2(u*104.,-76.);
    else q=vec2(u*89.,-110.);
    // Stützstellen auf Wange und Kinn mit dem jeweiligen Feld mitführen.
    if(j>=2)q+=q-source(q);
    samplesXY=vec4(source(q),q);
   }`],[gl.FRAGMENT_SHADER,fragment]]){
   const shader=gl.createShader(type)
   gl.shaderSource(shader,'#version 300 es\n'+src)
   gl.compileShader(shader)
   if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader))
   gl.attachShader(program,shader)
  }
  gl.transformFeedbackVaryings(program,['samplesXY'],gl.INTERLEAVED_ATTRIBS)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  for(const key of ['skull','shape','edge','templateShape','templateEdge','chin','rig','lipShift','lips','faceMove','correction'])loc[key]=gl.getUniformLocation(program,key)
  gl.uniform1i(gl.getUniformLocation(program,'dental'),1)
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
  gl.activeTexture(gl.TEXTURE0)
  loc.buffer=gl.createBuffer()
  gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER,loc.buffer)
  gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER,points.byteLength,gl.STREAM_READ)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  for(const param of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,param,gl.LINEAR)
 }
 // Der optionale Messpass schreibt ausschließlich Koordinaten, keine Bildfarbe.
 const points=new Float32Array(7*9*4)
 const maps=[$('#facePull'),$('#detailPull')]
 function showPoints(x,y,a,b,gain){
  const pulls=$('#showPull').checked,mesh=$('#liquidMesh').checked
  const visible=pulls||mesh
  $('#pullKey').hidden=!pulls
  for(const svg of maps)svg.style.display=visible?'block':'none'
  if(!visible)return
  if(gain){
   gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,loc.buffer)
   gl.enable(gl.RASTERIZER_DISCARD)
   gl.beginTransformFeedback(gl.POINTS)
   gl.drawArrays(gl.POINTS,3,points.length/4)
   gl.endTransformFeedback()
   gl.disable(gl.RASTERIZER_DISCARD)
   gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER,0,points)
   gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null)
  }
  let maximum=0,count=0
  for(const [index,svg] of maps.entries()){
   const project=(u,v)=>{
    const px=x+.5+a*u-b*v,py=y+.5+b*u+a*v
    const coords=index?[(px-x+80)*3.75,(py-y+7)*3.75]:[px,py]
    return coords.map(n=>n.toFixed(2)).join(' ')
   }
   let src='',dst='',moves='',net='',jaw=''
   if(gain&&mesh){
    const node=(row,col)=>{
     const i=(row*9+col)*4+2
     return project(points[i],points[i+1])
    }
    for(const row of [6,5,0,1,3,4]){
     for(let j=0;j<9;j++)net+=(j?'L':'M')+node(row,j)
    }
    for(let j=0;j<9;j++){
     const outer=j===0||j===8
     net+='M'+[6,5,...(outer?[2]:[0,1]),3,4].map(row=>node(row,j)).join('L')
    }
    jaw='M'+node(2,0)+'L'+node(3,1)+'L'+node(4,4)+'L'+node(3,7)+'L'+node(2,8)
   }
   if(gain&&pulls)for(let i=0;i<points.length;i+=4){
    const u=points[i],v=points[i+1],tx=points[i+2],ty=points[i+3]
    const len=Math.hypot(u-tx,v-ty)*Math.hypot(a,b)
    if(len<.15)continue
    if(!index){maximum=Math.max(maximum,len);count++}
    const from=project(u,v),to=project(tx,ty)
    src+='M'+from+'h0';dst+='M'+to+'h0';moves+='M'+from+'L'+to
   }
   if(!svg.childElementCount){
    // Zweiter SVG-Viewport beschneidet auch bei object-fit:contain den Bildrand.
    const size=index?'width="600" height="300"':'width="540" height="600"'
    svg.innerHTML='<svg '+size+' overflow="hidden" fill="none" stroke-linecap="round">'+
     '<path stroke="#b1ffca" stroke-opacity=".62" stroke-width=".8"/><path stroke="#ffbf69" stroke-width="1.8"/>'+
     '<path stroke="#102027" stroke-width="3"/><path stroke="#fff" stroke-width="1.15"/>'+
     '<path stroke="#ffbf69" stroke-width="8"/><path stroke="#172129" stroke-width="4.5"/>'+
     '<path stroke="#102027" stroke-width="6"/><path stroke="#b1ffca" stroke-width="4"/></svg>'
   }
   const paths=svg.firstChild.children
   ;[net,jaw,moves,moves,src,src,dst,dst].forEach((d,i)=>paths[i].setAttribute('d',d))
  }
  $('#pullDistance').value=count+' Züge · max. '+maximum.toFixed(1).replace('.',',')+' px'
 }
 function goal(data,t){
  if(!data?.cues?.length)return lautRig.target(data,t,null)
  const k=Math.max(0,Math.floor(t*25+.0001)),from=Math.max(0,Math.floor(k/300)*300-4)
  // Das Kurvenfenster kann zwei benachbarte Zeitblöcke umfassen.
  let blocks=cache.get(data.cues)
  if(!blocks)cache.set(data.cues,blocks=[])
  let block=blocks.find(b=>b.from===from)
  if(!block||block.from!==from||block.sound!==data.sound){
   let rows=motionRig.targets(data,from,from+310)
   if(data.sound?.length)rows=motionRig.soundTargets(data,from,rows)
   blocks[(Math.floor(k/300)%2)]=block={from,rows,sound:data.sound}
  }
  const target=lautRig.target(data,t,block.rows[k-from])
  if(data.pairs&&window.transferPair)return window.transferPair(data,t,target)
  return window.guidePause?.(data,t,target)??target
 }
 const initialPose=[0,100,0,0,0,0,100,0,65,1,0]
 function lipRadius(target){
  return limit(41+(target[1]-90)*.27+adjust.width,26,49)
 }
 function requested(target){
  // Kleine Spalte bleiben sichtbar, große Vokale öffnen flacher.
  const h=target[0]
  if(h<=0)return 0
  const gap=h<=8?h*1.16:9.28+(h-8)*.49
  return limit(gap+adjust.bottom-adjust.top,0,28)
 }
 function solve(index,target,gain){
  const p=lipProfile[index],f=motionData.features[index]
  const opening=(p[33]+p[39]+2*p[43]+p[47]+p[53])/6
  const [height,width]=target
  // Kein Aufreißen einer geschlossenen Lippe. Sichtbare Textur begrenzt
  // die Vergrößerung. Die übrige Bewegung geht in Kiefer und Mundwinkel.
  const scale=limit((height-opening)/Math.max(1,opening),-1,Math.min(.46,5/Math.max(1,opening)))
  const change=height===0?-gain:scale*gain
  const [,,round,smile,offset,tilt,hinge,pressure,eyes,active,mood]=target.pose||initialPose
  const lateral=gain*limit((ready&&bones.checked?adjust.width:0)+(width-f[1])*.34-.017*round,ready&&bones.checked?-13:-7,ready&&bones.checked?10:5)
  const movement=j=>tissueModel[0][j]*(height-opening)+tissueModel[1][j]*(width-f[1])
  const jaw=gain*active*limit((movement(0)+offset*.6)*hinge/100,-9,7)
  const lift=mood>1?0:mood*active*2.5
  const corner=gain*limit(-.5*smile-lift,-4,4)
  const air=active*pressure/100
  return [p[0],p[1],lateral,change,jaw,opening,corner,gain*tilt*.46,gain*round*.012,
   gain*air*4,gain*active*limit(movement(1)-lift-air*1.6,-4,4),
   -gain*active*mood*eyes*.03,gain*active*eyes*(mood>1?-.024:mood*.016)]
 }

 const compare=$('#comparePose'), info=$('#poseInfo')
 const stable=$('#stable').getContext('2d'), hybrid=$('#hybrid').getContext('2d'), teacher=$('#teacher').getContext('2d')
 const refs=poseData.teachers.map(([,src])=>{
  const img=new Image()
  img.onload=()=>{if(compare.checked&&!session)drawAt(audio.currentTime)}
  img.src=src
  return img
 })
 const patch=document.createElement('canvas')
 patch.width=176;patch.height=112
 const brush=patch.getContext('2d')
 function compareFrames(data,t,target,gain,x,y,a,b,opening,dx,change){
  const i=videoFrame,[sx,sy]=poseData.pose[i]
  if(gain){
   gl.uniform2f(loc.correction,sx,sy)
   gl.drawArrays(gl.TRIANGLES,0,3)
   gl.uniform2f(loc.correction,0,0)
   stable.drawImage(surface,x-80,y-7,160,80,0,0,600,300)
  }else stable.drawImage(zoom.canvas,0,0)
  hybrid.drawImage(stable.canvas,0,0)
  let note='Atlas nicht nötig'
  const wanted=gain?opening+(target[0]-opening)*gain:opening
  if(wanted>opening*(1+change)+1 && wanted>2 && atlas.naturalWidth){
   const src=mouthFrames[i], width=src[5]+2*dx
   let best=Infinity,index=0
   for(const [j,m] of mouthFrames.entries()){
    const cost=(m[4]-wanted)**2+.18*(m[5]-width)**2+.25*(m[6]-src[6])**2
    if(cost<best){best=cost;index=j}
   }
   const m=mouthFrames[index],cx=(m[7]+m[9])/2,cy=(m[12]+m[14])/2
   brush.globalCompositeOperation='copy'
   brush.drawImage(atlas,index%16*176,Math.floor(index/16)*112,176,112,0,0,176,112)
   brush.globalCompositeOperation='destination-in'
   brush.save()
   brush.translate(cx,cy);brush.scale(m[5]*.72,Math.max(24,m[4]*.5+21))
   const mask=brush.createRadialGradient(0,0,0,0,0,1)
   mask.addColorStop(.74,'white');mask.addColorStop(1,'transparent')
   brush.fillStyle=mask;brush.fillRect(-2,-3,4,6);brush.restore()
   const p=lipProfile[i],mx=p[0],my=p[42]+.15*(wanted-opening)
   const scale=limit(width/m[5],.85,1.15)
   hybrid.save()
   hybrid.scale(3.75,3.75)
   hybrid.translate(80+sx,7+sy)
   hybrid.transform(a,b,-b,a,0,0)
   hybrid.translate(mx,my)
   hybrid.scale(scale,limit(wanted/Math.max(1,m[4]),.75,1.25))
   hybrid.drawImage(patch,-cx,-cy)
   hybrid.restore()
   note='Atlasbild '+index
  }
  const j=samples.indexOf(data),k=Math.floor(t*25+.0001)
  teacher.clearRect(0,0,600,300)
  const available=refs[j]?.naturalWidth&&k<poseData.teachers[j][0]
  if(available)teacher.drawImage(refs[j],k%16*160,Math.floor(k/16)*80,160,80,0,0,600,300)
  $('#refTitle').textContent=available?'D · LatentSync · '+k:'D · Keine Referenz'
  info.textContent='Korrektur '+(gain?Math.hypot(sx,sy):0).toFixed(2)+' px · '+note+' · Öffnung '+opening.toFixed(1)+' → '+wanted.toFixed(1)+' px'
 }
 let textureFrame=null
 const chart=$('#liquidCurve').getContext('2d')
 function drawCurve(data,t,target,gain,opening,change){
  chart.canvas.hidden=$('#liquidLegend').hidden=$('#liquidHint').hidden=!target
  if(!target)return
  const k=Math.floor(t*25+.0001)
  const duration=track?audio.duration:data?.cues?.at(-1)?.[0]
  const n=Number.isFinite(duration)?Math.max(k+1,Math.ceil(duration*25)):k+26
  const wanted=[],result=[]
  for(let i=Math.max(0,k-25);i<=Math.min(n-1,k+25);i++){
   const j=i-k+25
   if(i===k){
    wanted[j]=target[0]
    result[j]=bones.checked&&ready?opening+gain*(requested(target)-opening):opening*(1+change)
   }else{
    const next=goal(data,i/25)
    const index=(videoFrame+i-k+lipProfile.length)%lipProfile.length
    const [,,,delta,,gap]=solve(index,next,gain)
    wanted[j]=next[0]
    result[j]=bones.checked&&ready?gap+gain*(requested(next)-gap):gap*(1+delta)
   }
  }
  motionRig.graph(chart,k,n,i=>wanted[i-k+25],i=>result[i-k+25])
  const px=v=>v.toFixed(1).replace('.',',')
  $('#liquidGap').value=px(wanted[25])+' → '+px(result[25])+' px'
  $('#liquidLegend strong').textContent=raw.checked||!gain?'Original':'Verformung'
 }
 function draw(data,t){
  const waiting=clip.readyState<2||clip.seeking
  // Während des Decoderwechsels die letzte Textur mit ihren Ankern behalten.
  if(waiting&&(!session?.audio||textureFrame===null||raw.checked||!+strength.value))return
  if(waiting)videoFrame=textureFrame
  const frame=!waiting&&window.VideoFrame?new VideoFrame(clip):null
  try{
   if(frame)videoFrame=limit(Math.round(frame.timestamp/40000),0,lipProfile.length-1)
   // Das Video wiederholt sich. Nur die Geometrie folgt seinem Zeitstempel.
   const target=goal(data,t), gain=raw.checked||!target?0:+strength.value/100
   const [x,y,a,b]=skullTrack[videoFrame]
   if(bones.checked&&!ready&&atlas.naturalWidth){
    brush.drawImage(atlas,3*176,18*112,176,112,0,0,176,112)
    gl.activeTexture(gl.TEXTURE1)
    // Unter file:// ist der Atlas fremdherkünftig und der Upload wirft.
    // Ohne Rücksetzen landet das Video danach in Einheit 1 und verdirbt auch
    // das klassische Verflüssigen.
    try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,patch);ready=true}
    catch(err){
     console.warn('Kiefermodus braucht Mundstuhl.cmd (http):',err.message)
     bones.checked=false;bones.disabled=true;$('#jawPanel').hidden=true
    }finally{gl.activeTexture(gl.TEXTURE0)}
    if(ready)gl.uniform2fv(loc.templateEdge,profiles[291])
   }
   anchors.length=0
   const layered=ready&&bones.checked&&gain>0
   const [mid,radius,dx,change,jaw,opening,corner,tilt,round,air,cheek,brow,lid]=solve(videoFrame,target||[0,0],gain)
   if(!layered)$('#angle').value=''
   if(!gain)out.drawImage(frame||clip,0,60,540,600,0,0,540,600)
   else{
    if(!waiting){
     gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,frame||clip)
     textureFrame=videoFrame
    }
    gl.uniform4f(loc.skull,x,y,a,b)
    gl.uniform4f(loc.shape,mid,radius,dx,change)
    gl.uniform2fv(loc.edge,profiles[videoFrame])
    gl.uniform3f(loc.templateShape,lipProfile[291][1],lipRadius(target),lipProfile[291][0])
    const h=layered?requested(target):0
    const pose=articulation(h,target.pose?.[6]??100)
    const lift=({T:7,S:4,I:3,E:2,A:1})[target.code]??0
    gl.uniform4f(loc.rig,layered?gain:0,h,pose.teeth,lift+Number(tip.value))
    gl.uniform1f(loc.lipShift,(adjust.top+adjust.bottom)/2)
    gl.uniform1f(loc.chin,layered? .65*gain*(pose.chin-articulation(opening,100).chin):jaw)
    $('#angle').value=layered?(pose.angle*180/Math.PI).toFixed(1)+'°':''

    gl.uniform4f(loc.lips,corner,tilt,round,layered?limit(.09+round*.14-.009*h,-.08,.22):0)
    // Die Wange folgt den Mundwinkeln auch zwischen zwei Lauten.
    const stretch=layered?gain*(lipRadius(target)-41):0
    gl.uniform4f(loc.faceMove,air+.19*stretch,cheek-.12*stretch,brow,lid)
    gl.drawArrays(gl.TRIANGLES,0,3)
    out.drawImage(surface,0,0)
   }
   zoom.drawImage(screen,x-80,y-7,160,80,0,0,600,300)
   if(layered&&pins.checked)handles(a,b,mid,lipRadius(target),requested(target),corner,tilt,round)
   if(gain){
    // Gleiche Textur und Lautzeit. Die Z-Schätzung steuert nur die zweite Karte.
    const [h,w,c]=lipDepth.weights
    const predicted=limit(h*target[0]+w*target[1]+c,...lipDepth.bounds)
    const depth=gain*limit((predicted-lipDepth.source[videoFrame])*.065,-.32,.32)
    gl.uniform4f(loc.lips,corner,tilt,round,depth)
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(Math.floor(x-82),Math.floor(600-y-75),165,85)
    gl.drawArrays(gl.TRIANGLES,0,3)
    gl.disable(gl.SCISSOR_TEST)
    depthView.drawImage(surface,x-80,y-7,160,80,0,0,600,300)
    gl.uniform4f(loc.lips,corner,tilt,round,0)
   }else depthView.drawImage(screen,x-80,y-7,160,80,0,0,600,300)
   if(compare.checked)compareFrames(data,t,target,gain,x,y,a,b,opening,dx,change)
   showPoints(x,y,a,b,gain)
   drawCurve(data,t,target,gain,opening,change)
   lautRig.display(target,data)
   const limited=target&&gain&&target[0]>Math.min(opening*1.46,opening+5)+1
   $('#liquidFrame').value='Bild '+videoFrame+' · '+(!gain?'Original':layered?'Kiefer':limited?'Öffnung begrenzt':'Verformt')
  }finally{frame?.close()}
 }
 function disabled(){
  $('#renderer option[value=liquid]').disabled=true
  $('#liquidError').hidden=false
  if(renderer.value==='liquid'){renderer.value='original';switchRenderer()}
 }
 const anchors=[]
 function handles(a,b,mid,r,h,corner,tilt,round){
  const side=32+corner+(adjust.top+adjust.bottom)/2
  const y=30+.24*h+round+(adjust.top+adjust.bottom)/2
  anchors.length=0
  zoom.save()
  for(const [key,u,v] of [['width',mid-r,side-tilt],['width',mid+r,side+tilt],['top',mid,y-h/2-4],['bottom',mid,y+h/2+4]]){
   const x=(80+a*u-b*v)*3.75, py=(7+b*u+a*v)*3.75
   anchors.push({key,x,y:py,sign:u<0?-1:1,a,b})
   zoom.beginPath();zoom.arc(x,py,8,0,Math.PI*2)
   zoom.fillStyle='#c5ed97';zoom.fill();zoom.strokeStyle='#202428';zoom.lineWidth=2;zoom.stroke()
  }
  zoom.restore()
 }
 function init(){
  const view=zoom.canvas
  function redraw(){
   $('#jawPanel').hidden=!bones.checked
   view.style.touchAction=bones.checked&&pins.checked?'none':'auto'
   if(!session)drawAt(audio.currentTime)
  }
  for(const el of [bones,pins,axis,tip])el.oninput=redraw
  $('#resetJaw').onclick=()=>{
   axis.value=-32;tip.value=adjust.width=adjust.top=adjust.bottom=0;redraw()
  }
  function mouse(e){
   const box=view.getBoundingClientRect()
   const scale=Math.min(box.width/600,box.height/300)
   return [300+(e.clientX-box.left-box.width/2)/scale,150+(e.clientY-box.top-box.height/2)/scale]
  }
  let drag
  view.onpointerdown=e=>{
   if(!bones.checked||!pins.checked||raw.checked)return
   const [x,y]=mouse(e),p=anchors.find(p=>Math.hypot(x-p.x,y-p.y)<15)
   if(!p)return
   drag={...p,x,y,start:adjust[p.key]}
   view.setPointerCapture(e.pointerId)
  }
  view.onlostpointercapture=()=>{drag=null}
  view.onpointermove=e=>{
   if(!drag)return
   const [x,y]=mouse(e),{key,a,b,sign,start}=drag
   const dx=x-drag.x,dy=y-drag.y
   const d=key==='width'?sign*(a*dx+b*dy):a*dy-b*dx
   adjust[key]=limit(start+d/3.75/(a*a+b*b),-7,7)
   redraw()
  }
  try{setup()}catch(err){console.error(err);disabled();return}
  surface.addEventListener('webglcontextlost',disabled)
  for(const el of [strength,raw,$('#showPull'),$('#liquidMesh')])el.oninput=()=>{
   $('#strengthValue').value=strength.value+' %'
   strength.disabled=raw.checked
   if(!session)drawAt(audio.currentTime)
  }
  $('#liquidP').onclick=()=>$('#inspect').click()
 }
 return {init,draw,solve,goal}
})()
