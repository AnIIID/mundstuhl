'use strict';
if (window.lab) {
  const $ = id => document.getElementById(id);
  const media = $('media'), fps = lab.fps, selector = $('clip');
  const green = '#9ef1d2', orange = '#ffab69', ink = '#12191e';
  const original = $('original').getContext('2d'), model = $('model').getContext('2d');
  const list = lab.takes.flatMap(take => take.clips.map(clip => ({take, clip})));
  list.forEach(({take, clip}, i) => selector.add(new Option(take.name + ' · ' + clip.label, i)));
  let clip, take, mode = 'B', index = -1;
  const add = (a,b) => a.map((v,i)=>v+b[i]);
  const mul = (a,r) => r.map((_,i)=>a[0]*r[0][i]+a[1]*r[1][i]+a[2]*r[2][i]);
  function line(g, pts, color, width=2, fill=false) {
    g.beginPath();
    for (const [x,y] of pts) g.lineTo(x,y);
    if (fill) {g.closePath(); g.fillStyle = color; g.fill();}
    else {g.strokeStyle = color; g.lineWidth = width; g.stroke();}
  }
  function dot(g,p,r,color) {
    g.beginPath(); g.arc(p[0],p[1],r,0,Math.PI*2); g.fillStyle=color; g.fill();
  }
  function text(g,s,x,y,color=green) {
    g.font='20px Consolas, monospace'; g.fillStyle=color; g.fillText(s,x,y);
  }
  // Mirror the fitted deformation in rig.py. The independent axial rotation
  // is applied before the residual deformation of each skin vertex.
  function skin(s,u) {
    const d = [1,...u.map((v,i)=>(v-s.mean[i])/s.std[i])];
    const c=Math.cos(u[0]), sn=Math.sin(u[0]);
    const mesh=s.rest.map(([x,y,z],i)=>{
      const dy=y-s.hinge[1], dz=z-s.hinge[2], w=s.weight[i];
      x+=w*u[8]; z+=w*u[9];
      y+=w*((c-1)*dy-sn*dz+.25*(1-c));
      z+=w*(sn*dy+(c-1)*dz-.75*(1-c));
      for(let j=0;j<d.length;j++){
        const b=s.beta[j][i];
        x+=d[j]*b[0]; y+=d[j]*b[1]; z+=d[j]*b[2];
      }
      return [x,y,z];
    });
    s.top.forEach((v,i)=>{
      const a=mesh[v], b=mesh[s.bottom[i]], mid=(a[1]+b[1])/2;
      const half=Math.min(Math.max(0,b[1]-a[1]),u[1]*1.3)/2;
      a[1]=mid-half; b[1]=mid+half;
      for(const axis of [0,2]){
        const shift=(b[axis]-a[axis])*.5*Math.max(0,1-u[1]/.02);
        a[axis]+=shift; b[axis]-=shift;
      }
    });
    mesh[13][1]=u[4]-u[1]/2; mesh[14][1]=u[4]+u[1]/2;
    return mesh;
  }
  function render(g,part,i,angle,show) {
    const u=part.control[i], s=take.skin, rot=part.rotation[i];
    const sin=Math.sin(angle), cos=Math.cos(angle);
    const camera=([x,y,z])=>[450+181*(x*cos+(z-.52)*sin),218+181*y, (z-.52)*cos-x*sin];
    const project=p=>camera(add(mul(p,rot),part.offset[i]));
    const grid='#253238';
    g.fillStyle=ink; g.fillRect(0,0,900,580);
    for(let x=0;x<900;x+=45) line(g,[[x,0],[x,580]],grid,1);
    for(let y=0;y<580;y+=45) line(g,[[0,y],[900,y]],grid,1);
    const pts=skin(s,u).map(project), jaw=part.jaw[i].map(project);
    const neck=part.neck[i].map(camera);
    const cranium = (axis,t) => {
      const p=[.81*Math.cos(t),1.01*Math.sin(t),0];
      if(axis===1) p.splice(0,3,0,p[1],.96*Math.cos(t));
      if(axis===2) p.splice(0,3,p[0],0,.96*Math.sin(t));
      return project(add([0,-.12,.64],p));
    };
    g.lineJoin=g.lineCap='round';
    line(g,neck,'#394950',42);
    for(const axis of [0,1,2]){
      const ring=Array.from({length:81},(_,k)=>cranium(axis,k*Math.PI/40));
      if(axis===0) line(g,ring,'#23343e',1,true);
      line(g,ring,'#58727c',2);
    }
    const sorted=lab.faces.map(f=>[f,pts[f[0]][2]+pts[f[1]][2]+pts[f[2]][2]]).sort((a,b)=>b[1]-a[1]);
    for(const [f] of sorted) {
      const [a,b,c]=f.map(k=>pts[k]);
      const dx=b[0]-a[0], dy=b[1]-a[1], dz=(b[2]-a[2])*181;
      const ex=c[0]-a[0], ey=c[1]-a[1], ez=(c[2]-a[2])*181;
      const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex;
      const light=(.44*nx+.52*ny+.72*nz)*Math.sign(nz)/(Math.hypot(nx,ny,nz)||1);
      const hue=61+Math.round(93*light);
      const color='rgb('+hue+','+(hue+23)+','+(hue+30)+')';
      line(g,[a,b,c],color,1,true);
      line(g,[a,b,c,a],show?'#344d5980':color,1);
    }
    const mouth=[78,...s.top,308,...s.bottom.slice().reverse(),78].map(k=>pts[k]);
    line(g,mouth,ink,1,true); line(g,mouth,green,2);
    for (const ids of [[33,160,159,158,133,153,145,144],[362,385,386,387,263,373,374,380]]) {
      const eye=ids.map(k=>pts[k]);
      line(g,eye,'#d7e6ea',1,true);
      g.save(); g.clip(); dot(g,pts[ids[0]===33?468:473],10,ink); g.restore();
      line(g,[...eye,eye[0]],'#364852',2);
    }
    if(show) {
      line(g,neck,green,5); neck.forEach(p=>dot(g,p,7,green));
      for(const sign of [-1,1]){
        const hinge=project(add(s.hinge,[.63*sign,0,0]));
        const j=sign===-1?0:3;
        line(g,[project([sign*.38,-.16,.04]),hinge,neck[2]],green,3);
        dot(g,hinge,12,ink); dot(g,hinge,10,green);
        line(g,[jaw[j],jaw[j+1],jaw[j+2],jaw[6]],orange,6);
        dot(g,jaw[j],6,orange);
      }
      line(g,[jaw[6],jaw[7]],orange,3);
      dot(g,project(part.upper),5,green); dot(g,jaw[7],5,orange);
      text(g,'Schädel / Hals',22,37); text(g,'Unterkiefer',22,67,orange);
    }
    text(g,'Kiefer  '+(u[0]*180/Math.PI).toFixed(1)+'°',22,551,orange);
    text(g,'Ansicht  '+Math.round(angle*180/Math.PI)+'°',716,551);
  }
  function photo(i) {
    const g=original;
    if(!clip.B) {render(g,clip.D,i,Math.PI/2,false); return;}
    if(!media.videoWidth) return;
    const scale=Math.max(900/768,580/take.height), dx=(900-768*scale)/2;
    g.drawImage(media,dx,(580-take.height*scale)/2,768*scale,take.height*scale);
    if(!clip.valid[i]) {text(g,'Interpoliert',24,40,orange); return;}
    if(!$('overlay').checked) return;
    const xy=([x,y])=>[dx+x*scale,(580-take.height*scale)/2+y*scale];
    clip.observed[i].forEach((q,j)=>{
      const a=xy(q),b=xy(clip.fit[i][j]);
      line(g,[a,b],'white',1); dot(g,a,3,green); dot(g,b,2,orange);
    });
    g.fillStyle=ink; g.fillRect(0,535,450,45);
    text(g,'Tracking',22,563); text(g,'Rekonstruktion B',160,563,orange);
  }
  function graph(i) {
    const g=$('chart').getContext('2d'), n=clip.D.control.length-1;
    g.fillStyle=ink;g.fillRect(0,0,1600,115);
    for(let j=0;j<=n;j+=fps)line(g,[[1600*j/n,0],[1600*j/n,115]],'#36434a',1);
    const zoom=95/Math.max(.18,...['B','D'].flatMap(k=>clip[k]?.control.map(c=>c[1])||[]));
    for(const part of ['B','D']) if(clip[part])
      line(g,clip[part].control.map((c,j)=>[j/n*1600,108-zoom*c[1]]),part==='B'?green:orange,2.4);
    line(g,[[i/n*1600,0],[i/n*1600,115]],'white',3);
  }
  function draw(i) {
    index=i;
    $('time').textContent=(clip.start+i/fps).toFixed(2)+' s · #'+i;
    $('seek').value=i;
    $('readout').textContent='Öffnung '+(clip[mode].control[i][1]*100).toFixed(1)+' % des Augenabstands';
    photo(i);render(model,clip[mode],i,+$('turn').value*Math.PI/180,$('bones').checked);graph(i);
  }
  const last=()=>clip.D.control.length-1;
  function seek(i) {
    media.pause();
    const target=Math.min(last(),Math.max(0,i));
    media.currentTime=clip.start+(target+.2)/fps;
    draw(target);
  }
  function choose(m) {
    mode=m;
    for(const id of ['B','C','D']){
      $(id).disabled=!clip[id];
      $(id).setAttribute('aria-pressed',String(m===id));
    }
    $('description').textContent={
      B:'B · Kopf, Kinn, Lippen und Augen folgen den Videomessungen. Das Netz rekonstruiert die Hautbewegung.',
      C:'C · Lippen und Unterkiefer folgen dem Ton. Kopf, Blick und Lider bleiben wie in B.',
      D:'D · Der Ton steuert den Mund und wählt Gesten aus der Kalibrierung. Die Kopfbewegung ist eine mögliche Variante.'
    }[m];
    draw(Math.max(index,0));
  }
  function load() {
    ({take,clip}=list[+selector.value]);
    index=0;
    media.pause();
    media.src='../_tools/riglabor/'+(clip.B?take.video:'eingabe.wav');
    media.playbackRate=+$('rate').value;
    $('seek').max=last();
    $('notice').hidden=true;
    $('overlay').parentElement.style.visibility=clip.B?'visible':'hidden';
    document.querySelector('article b').textContent=clip.B?'A · Aufnahme':'D · Profil';
    document.querySelector('.bar .a').hidden=!clip.B;
    const s=clip.score;
    $('score').textContent=s ? lab.encoder+'   /   '+s.valid+' von '+s.frames+' Bildern   ·   Kinnfehler starr '+s.chin_fixed+' % · vertikal '+s.chin_vertical+' % · frei 3D '+s.chin_xyz+' % · Gelenk '+s.chin_joint+' %   ·   Fehler der Mundöffnung aus Ton '+s.gap_audio+' %   ·   jeweils bezogen auf den Abstand der äußeren Augenwinkel.' : 'Zusätzliche Tonspur ohne Videoreferenz · Profil und frei drehbare Ansicht';
    choose(clip.B?'B':'D');
    media.onloadedmetadata=()=>seek(0);
  }
  media.onerror=()=>{ $('notice').hidden=false; $('notice').textContent='Quelldatei fehlt oder kann nicht abgespielt werden.'; };
  media.onplay=()=>{$('play').textContent='Pause';};
  media.onpause=()=>{$('play').textContent='Start';};
  media.onseeked=()=>draw(index);
  $('play').onclick=()=>{
    if(!media.paused) return media.pause();
    if(index>=last()) seek(0);
    media.play().catch(err=>{
      if(err.name!=='AbortError'){
        $('notice').hidden=false;
        $('notice').textContent=err.message;
      }
    });
  };
  function sync(seconds) {
    if(!media.paused && !media.seeking){
      const i=Math.floor((seconds-clip.start)*fps+1e-5);
      if(i>last())seek(last());
      else if(i>=0 && i!==index)draw(i);
    }
  }
  // Prefer presentation timestamps when the source has actual video.
  // Time updates keep a background tab in sync if animation frames stop.
  function tick() {
    if(!clip.B || !media.requestVideoFrameCallback) sync(media.currentTime);
    requestAnimationFrame(tick);
  }
  function frame(now, data) {
    if(clip.B) sync(data.mediaTime);
    media.requestVideoFrameCallback(frame);
  }
  media.ontimeupdate=()=>sync(media.currentTime);
  media.onended=()=>draw(last());
  $('turn').oninput=$('overlay').onchange=$('bones').onchange=()=>draw(index);
  $('reset').onclick=()=>{$('turn').value=0;draw(index);};
  $('next').onclick=()=>seek(index+1);
  $('back').onclick=()=>seek(index-1);
  $('rate').onchange=()=>media.playbackRate=+$('rate').value;
  $('seek').oninput=e=>seek(+e.target.value);
  $('chart').onclick=e=>seek(Math.round(last()*e.offsetX/e.target.clientWidth));
  for(const name of ['B','C','D']) $(name).onclick=()=>choose(name);
  selector.onchange=load;
  load(); tick();
  if(media.requestVideoFrameCallback) media.requestVideoFrameCallback(frame);
}
