import * as T from '../../_tools/humanoit/node_modules/three/build/three.module.js'
import {mergeGeometries} from '../../_tools/humanoit/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'

// Millimeter in der A-Pose. Die zusätzliche Lederlage sitzt über dem
// Motorradjacken-Schnitt. Getrennte Nähte behalten eine harte Lichtkante.
export function leatherDetails(group){
 const {abs,sin,cos,PI}=Math
 const leather=new T.MeshStandardMaterial({name:'Rissleder',color:'#94765d',side:T.DoubleSide,roughness:.71,vertexColors:true})
 const trim=new T.MeshStandardMaterial({name:'Schnittkante',color:'#63401e',roughness:.87})
 const thread=new T.MeshStandardMaterial({name:'Leinengarn',color:'#a67544',roughness:.95})
 const brass=new T.MeshStandardMaterial({name:'Messing',color:'#956836',roughness:.59,metalness:.53})
 const dark=new T.MeshStandardMaterial({name:'Brüniert',color:'#422912',roughness:.62,metalness:.62})
 const parts=new Map()
 function add(mat,g){
  if(!parts.has(mat))parts.set(mat,[])
  parts.get(mat).push(g)
 }
 function tube(fn,r,mat,count=24){
  const pts=Array.from({length:count+1},(_,i)=>new T.Vector3(...fn(i/count)))
  add(mat,new T.TubeGeometry(new T.CatmullRomCurve3(pts),count,r,6,false))
 }
 function seam(fn,count){
  tube(fn,1.3,trim,count)
  for(let i=0;i<count;i++)tube(t=>{
   const [x,y,z]=fn((i+.16+.63*t)/count)
   return [x,y,z+1.3]
  },.37,thread,2)
 }
 function panel(fn,n,m,scale=1){
  const g=new T.PlaneGeometry(1,1,n,m),colors=[]
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const k=j*(n+1)+i,u=i/n,v=j/m
   const [x,y,z]=fn(u,v)
   g.attributes.position.setXYZ(k,x,y,z)
   g.attributes.uv.setXY(k,(x+.23*z)/95,(y-.54*z)/91)
   const light=scale*(.95+.09*sin(x*.6+y*.29)+.075*cos(y*.52-x*.23)+.09*sin(8*x+y*4))
   const worn=Math.min(u*n,v*m,(1-u)*n,(1-v)*m)<1?1.66:1
   colors.push(light*worn,light*worn,light)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  add(leather,g)
 }
 for(const s of [-1,1]){
  const front=(x,y)=>151-.00114*x*x+.022*(1360-y)+1.2*sin(x*.18+y*.025)
  const flap=(u,v)=>{
   const x=47+104*u+v*(1.8-3.1*u)
   const y=1370+2*u-1.3*s-v*(19+8*(1-abs(2*u-1)))+1.2*sin(4*u+v)
   return [s*x,y,front(x,y)+(31*v+1)+(5+17*Math.min(1,2.1*v))*sin(PI*u)-6*u**4]
  }
  // Unterlegte Kante, doppelte Steppnaht, Schlagschatten und Buckelknopf.
  panel((u,v)=>{const [x,y,z]=flap(u,v);return [x,y-2.8,z-3]},32,9,.32)
  panel(flap,40,13,1.03)
  for(const u of [0,1])panel((a,b)=>{const [x,y,z]=flap(u,a);return [x,y,z-24*b]},10,3,.44)
  seam(t=>flap(t,.02),29)
  seam(t=>flap(t,.93),29)
  for(const u of [.02,.98])seam(t=>flap(u,t),9)
  const [x,y,z]=flap(.5,.55)
  for(const [r,h,mat] of [[8.3,1,dark],[7,2,brass]]){
   add(mat,new T.SphereGeometry(r,20,10).scale(1.09,.77,.41).rotateX(-.85).rotateY(.18*s).rotateZ(s*.1).translate(x,y+h+1,z+h+3.3))
  }
  add(brass,new T.TorusGeometry(7.1,.72,6,24).scale(1.09,.77,1).rotateX(-.85).rotateY(.18*s).rotateZ(s*.1).translate(x,y+2,z+5.4))
  // Die Rundung oben schließt die Patte auch von der Seite an die Jacke an.
  panel((u,v)=>{
   const [x,y,z]=flap(u,0)
   return [x,y+1.2*sin(PI*v),z-25*v]
  },32,6,.79)
  panel((u,v)=>{
   const [x,y,z]=flap(u,1)
   return [x,y-1.6*sin(PI*v),z-34*v]
  },32,5,.46)
 }
 for(const [mat,list] of parts){
  const geometry=mergeGeometries(list)
  geometry.scale(.001,.001,.001)
  const mesh=new T.Mesh(geometry,mat)
  mesh.name=mat.name
  group.add(mesh)
 }
}
