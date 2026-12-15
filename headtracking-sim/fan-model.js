/* Reused geometry from _Recherche/Lüfter 3D/model.js; dimensions in mm. */
window.createFanModel=function(THREE,renderer){
const mat=(color,roughness=.5,metalness=.05)=>new THREE.MeshStandardMaterial({color:new THREE.Color(color).convertSRGBToLinear(),roughness,metalness});
const plastic=mat(0x202221,.42,.10),edge=mat(0x181a19,.56,.05),rubber=mat(0x141614,.83,0),bladeMat=mat(0x252725,.43,.12),ribMat=mat(0x292b29,.5,.06);
const model=new THREE.Group();
const body=new THREE.Group();model.add(body);
const fixed=new THREE.Group(),rotor=new THREE.Group();body.add(fixed,rotor);rotor.position.z=-.6;
function mesh(g,m,parent=fixed){const o=new THREE.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function cyl(r1,r2,h,z,m,parent=fixed,segments=96){const o=mesh(new THREE.CylinderGeometry(r1,r2,h,segments),m,parent);o.rotation.x=Math.PI/2;o.position.z=z;return o;}
function annulus(ro,ri,depth,z,m,parent=fixed){const s=new THREE.Shape();s.absarc(0,0,ro,0,Math.PI*2,false);const hole=new THREE.Path();hole.absarc(0,0,ri,0,Math.PI*2,true);s.holes.push(hole);const o=mesh(new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.28,bevelThickness:.28,curveSegments:128}),m,parent);o.position.z=z;return o;}
// Open circular shroud. Layered injection-moulded flanges and rubber edge.
annulus(59.4,57.1,21,-10.5,plastic);
annulus(60,57.1,1.15,10.45,edge);
annulus(60,57.1,1.15,-11.6,edge);
annulus(60,59,1,9.5,rubber);
annulus(60,59,1,-10.5,rubber);
function extrudeShape(s,depth,z,m){const o=mesh(new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.65,bevelThickness:.65,bevelSegments:4,curveSegments:32}),m);o.position.z=z;return o;}
// Each corner lug is independent; there is deliberately no square perimeter.
for(let i=0;i<4;i++){
 const a=Math.PI/4+i*Math.PI/2,c=Math.cos(a),s=Math.sin(a);
 const lug=new THREE.Shape();
 lug.moveTo(51,-25);lug.bezierCurveTo(58,-21,59,-12,73,-4);lug.lineTo(73,4);lug.bezierCurveTo(59,12,58,21,51,25);lug.lineTo(51,21);lug.bezierCurveTo(56,17,59,9,69,1);lug.lineTo(69,-1);lug.bezierCurveTo(59,-9,56,-17,51,-21);lug.closePath();
 for(const z of [-10.7,8.2]){const o=extrudeShape(lug,2.5,z,plastic);o.rotation.z=a;}
 const x=52.5*Math.sign(c),y=52.5*Math.sign(s);
 for(const z of [-10.8,10.8]){const g=annulus(6.2,2.1,2,z-1,rubber);g.position.x=x;g.position.y=y;}
 const sleeve=annulus(5.2,2.1,23,-11.5,edge);sleeve.position.x=x;sleeve.position.y=y;
 // insertion socket, recessed black bore, and moulded retention collars.
 for(const z of [-9.5,9.5]){const g=annulus(5.5,2.3,.65,z,plastic);g.position.x=x;g.position.y=y;}
}
// Four curved rear motor supports.
for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2+.23;
 const sh=new THREE.Shape();sh.moveTo(15,-3);sh.bezierCurveTo(26,-4,39,-9,55,-14);sh.lineTo(56,-9);sh.bezierCurveTo(40,-3,26,3,15,3);sh.closePath();
 const o=extrudeShape(sh,2.5,-10.3,edge);o.rotation.z=a;
}
cyl(17,17,5,-8,edge);
const hubProfile=[new THREE.Vector2(20,-5),new THREE.Vector2(21.7,-3),new THREE.Vector2(22.5,3),new THREE.Vector2(22.4,7),new THREE.Vector2(21.8,10),new THREE.Vector2(20.1,11.8),new THREE.Vector2(18.7,12.7),new THREE.Vector2(16.9,13)];
const hub=mesh(new THREE.LatheGeometry(hubProfile,128),plastic,rotor);hub.rotation.x=Math.PI/2;
cyl(16.9,16.9,.5,12.7,mat(0x2d2f2c,.59,0),rotor);
// Broad swept aerofoil surfaces, thickness, twist, and real corrugation.
function point(u,v,side=1){
 const r=18+u*(37.5-2.0*Math.pow(Math.abs(2*v-1),6));
 const sweep=.51*Math.pow(u,.85);
 const width=.60*(.55+.45*Math.sin(Math.PI*u*.7));
 const a=sweep+(v-.5)*width;
 const taper=Math.sin(Math.PI*Math.min(1,u*5))*Math.sin(Math.PI*v);
 const rib=.20*Math.cos(u*24*Math.PI*2 + v*1.4)*Math.sin(Math.PI*v)*Math.min(1,u*9);
 const z=3.9+(v-.5)*(9.7-3.6*u)+2.4*Math.sin(Math.PI*v)*Math.sin(Math.PI*u)+rib+side*.42;
 return new THREE.Vector3(r*Math.cos(a),r*Math.sin(a),z);
}
function bladeGeometry(){
 const nu=160,nv=32,pos=[],idx=[];
 for(const side of [1,-1])for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){const p=point(i/nu,j/nv,side);pos.push(p.x,p.y,p.z);}
 const per=(nu+1)*(nv+1);
 for(let side=0;side<2;side++)for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const k=side*per+i*(nv+1)+j,l=k+nv+1;if(!side)idx.push(k,l,k+1,k+1,l,l+1);else idx.push(k,k+1,l,k+1,l+1,l);}
 for(let i=0;i<nu;i++)for(const j of [0,nv]){const k=i*(nv+1)+j,l=k+nv+1;idx.push(k,k+per,l,l,k+per,l+per);}
 for(let j=0;j<nv;j++)for(const i of [0,nu]){const k=i*(nv+1)+j;idx.push(k,k+1,k+per,k+1,k+per+1,k+per);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
const bladeGeo=bladeGeometry();
for(let i=0;i<7;i++){const b=mesh(bladeGeo,bladeMat,rotor);b.rotation.z=i*Math.PI*2/7+.15;}
// Centre logo is a texture on a true circular, rotating hub cap.
function textureCanvas(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.encoding=THREE.sRGBEncoding;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t;}
const logo=textureCanvas(1024,1024,(c,w,h)=>{c.fillStyle='#30322f';c.fillRect(0,0,w,h);c.textAlign='left';c.textBaseline='middle';c.font='bold 164px Arial';const a=c.measureText('be ').width,b=c.measureText('quiet!').width,x=(w-a-b)/2;c.fillStyle='#dddcd3';c.fillText('be ',x,h/2);c.fillStyle='#f08012';c.fillText('quiet!',x+a,h/2);});
const logoMesh=mesh(new THREE.CircleGeometry(16.8,128),new THREE.MeshStandardMaterial({map:logo,roughness:.68}),rotor);logoMesh.position.z=13.05;logoMesh.receiveShadow=false;
const rear=textureCanvas(1024,1024,(c,w,h)=>{c.fillStyle='#242622';c.fillRect(0,0,w,h);c.textAlign='center';c.fillStyle='#aaa99f';c.font='bold 118px Arial';c.fillText('be quiet!',w/2,350);c.font='43px Arial';c.fillText('SHADOW WINGS 2',w/2,460);c.fillText('120mm PWM · BL085',w/2,530);c.fillText('DC 12V    0.12A',w/2,600);c.font='35px Arial';c.fillText('CE   UKCA   ◇',w/2,710);});
const rm=mesh(new THREE.CircleGeometry(16.3,96),new THREE.MeshStandardMaterial({map:rear,roughness:.8}));rm.rotation.y=Math.PI;rm.position.z=-10.8;
// Moulded side-name strip placed tangentially to the ring, visible in side views.
const nameTex=textureCanvas(1024,256,(c,w,h)=>{c.fillStyle='#252725';c.fillRect(0,0,w,h);c.fillStyle='#454a41';c.font='bold 230px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('be quiet!',w/2,h/2);});
const sideName=mesh(new THREE.PlaneGeometry(37,5.8),new THREE.MeshStandardMaterial({map:nameTex,roughness:.5}));sideName.position.set(-59.85,0,0);sideName.rotation.set(0,-Math.PI/2,-Math.PI/2);
// Flat black four-wire lead; hidden in the photographic hero view.
const cable=new THREE.Group();fixed.add(cable);
for(let i=0;i<4;i++){
 const path=new THREE.CatmullRomCurve3([new THREE.Vector3(19+i*.7,-10,-10),new THREE.Vector3(40,-33-i*.8,-10),new THREE.Vector3(53,-53-i*.8,-9),new THREE.Vector3(68,-73-i*.8,-12),new THREE.Vector3(93,-87-i*.8,-17)]);
 mesh(new THREE.TubeGeometry(path,60,.42,6,false),rubber,cable);
}
const connector=mesh(new THREE.BoxGeometry(10,6,5),edge,cable);connector.position.set(97,-89,-17);
for(let i=0;i<4;i++){const pin=mesh(new THREE.BoxGeometry(1,2,2),mat(0xa49b69,.3,.6),cable);pin.position.set(94+i*2,-92,-17);}
cable.visible=false;
// Fit the actual visible vertices to the manufacturer's verified envelope.
// Rotated local bounding boxes overestimate corner lugs; measure vertices.
body.updateMatrixWorld(true);
const envelope=new THREE.Box3(),vertex=new THREE.Vector3();
body.traverse(o=>{if(!o.isMesh)return;let parent=o;while(parent){if(!parent.visible)return;parent=parent.parent;}const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++)envelope.expandByPoint(vertex.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld));});
const size=envelope.getSize(new THREE.Vector3()),center=envelope.getCenter(new THREE.Vector3());
body.scale.set(120/size.x,120/size.y,25/size.z);body.position.copy(center.multiply(body.scale).negate());

return model;
};
