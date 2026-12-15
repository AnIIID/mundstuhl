// Die beiden Serena-Sätze enthalten kuratierte Lautpaare mit Buchstabenzeiten.
// Andere Texte haben bestenfalls CTC-Anker, deshalb getrennt ausweisen.
const ipa = {
  'ɡ':'T', 'uː':'U', t:'T', 'ə':'ə', n:'T', m:'M', 'ɔ':'O', 'ʁ':'T',
  h:'H', 'ɔʏ':'OI', p:'P', o:'O', b:'B', 'iː':'I', 'ɐ':'ɐ',
  v:'F', a:'A', s:'S', 'aʊ':'AU'
}
const clamp = (x,lo=0,hi=1) => Math.min(hi,Math.max(lo,x))
const mix = (a,b,f) => a+(b-a)*f
const smooth = x => x*x*(3-2*x)
const stop = c => ['B','P','M'].includes(c)
export const standard = {lips:62, jaw:105, skin:164, coupling:56, damping:100}

export function scoreFor(take,rig) {
  if (!take.pairs?.length) {
    const phones = rig.phonemes(take.marks || [])
    const pairs = []
    for (let i=1;i<phones.length;i++) {
      const a=phones[i-1], b=phones[i]
      if (b.time-a.time<=.32) pairs.push([a.time,b.time,a.code+' → '+b.code])
    }
    return {phones,pairs,curated:false}
  }
  const sounds = new Map()
  for (const [from,to,label] of take.pairs) {
    const [a,b]=label.split(' → ')
    sounds.set(from,a)
    sounds.set(to,b)
  }
  const phones=Array.from(sounds,([time,symbol])=>({time,code:ipa[symbol] || 'T'}))
  return {phones,pairs:take.pairs,curated:true}
}

// Zwei Stützstellen pro Verschluss. Der Kiefer darf dabei offen bleiben.
// Zeiten der kurzen Vokale zwischen zwei Verschlüssen nicht überschreiben.
function anchors(phones,duration) {
  const keys=[{time:-1,code:'X'}]
  const add=(time,code)=>keys.push({time,code})
  for (const [i,{time,code}] of phones.entries()) {
    const prev=phones[i-1]?.time ?? -1
    const next=phones[i+1]?.time ?? duration+.3
    if (time-prev>.32) {
      add(prev+.14,'X')
      add(time-.12,'X')
    }
    if (stop(code)) {
      add(time-Math.min(code==='M' ? .044 : .055,(time-prev)*.55),code)
      add(time,code)
    } else {
      add(time-Math.min(.018,(time-prev)*.22),code[0])
      const glide=stop(phones[i+1]?.code) ? .36 : .6
      if (code.length>1) add(time+Math.min(.115,(next-time)*glide),code[1])
    }
  }
  add(keys.at(-1).time+.14,'X')
  add(duration+1,'X')
  return keys
}

function shape(code,rig) {
  // Abgeschwächte Ziele für unbetonte Silben, z. B. das Ende von „probieren“.
  if (code==='ə' || code==='ɐ') {
    const vowel=shape(code==='ə'?'E':'A',rig)
    return interpolate(shape('X',rig),vowel,code==='ə' ? .61 : .46,Object.keys(vowel))
  }
  const [open,width,round,corner,chin,tilt,,pressure]=rig.profile(code)
  const gap=stop(code)?0:open*.215
  return {gap,width:clamp((width-98)*.68,-15,12),round:round/100,corner,tilt,
    jawAngle:clamp(.009*gap+chin*.006,0,.39),pressure:pressure/100}
}
const lips=['gap','width','round','tilt','corner']
const jaw=['jawAngle','jawSide','jawForward']
const cheeks=['leftX','leftY','rightX','rightY']
const motion=[...lips,...jaw,...cheeks]
const head=['yaw','pitch','roll','brow','blink']

function interpolate(a,b,f,keys) {
  const result={}
  for (const key of keys) result[key]=mix(a[key],b[key],f)
  return result
}

// 200 Hz in Medienzeit. Zusätzliche Knoten exakt an Kontaktgrenzen, damit
// selbst ein Sprung zwischen zwei 25-Hz-Bildern denselben Schluss trifft.
export function targets(score,duration,rig,frames=[]) {
  const knots=anchors(score.phones,duration)
  const profiles=new Map()
  for (const k of knots) {
    if (!profiles.has(k.code)) profiles.set(k.code,shape(k.code,rig))
    k.pose=profiles.get(k.code)
  }
  const times=new Set([duration])
  for (let i=0;i<duration*200;i++) times.add(i/200)
  for (const {time} of knots) if (time>0 && time<duration) times.add(time)
  const rows=[]
  let index=0
  for (const t of Array.from(times).sort((a,b)=>a-b)) {
    while (knots[index+1].time<=t) index++
    const a=knots[index], b=knots[index+1]
    const f=smooth((t-a.time)/(b.time-a.time))
    const p=interpolate(a.pose,b.pose,f,[...lips,'jawAngle','pressure'])
    const i=Math.floor(t*25)
    const source=frames[Math.min(i,frames.length-1)]
    const next=frames[Math.min(i+1,frames.length-1)]
    const sample=(key,defaultValue=0)=>source?mix(source[key],next[key],t*25-i):defaultValue
    for (const k of head) p[k]=sample(k)
    p.jawSide=sample('side')
    p.jawForward=sample('forward')
    for (const [j,key] of cheeks.entries()) {
      const base=source?mix(source.cheeks[j],next.cheeks[j],t*25-i):0
      p[key]=clamp(base+[ -3,-1,3,-1 ][j]*p.pressure,-10,10)
    }
    // Kalibrierung liefert das Eigenziel des Kiefers mit. Ohne Textmarken
    // bleiben alle Ziele auf der Tonspur des Labors.
    if (!score.phones.length) {
      for (const k of lips) p[k]=sample(k)
      p.jawAngle=sample('angle')
    } else if (source) {
      p.jawAngle=mix(p.jawAngle,sample('angle'),.45)
      p.tilt+=sample('tilt')*.5
    }
    p.gap=clamp(p.gap,0,24)
    p.width=clamp(p.width,-15,12)
    const contact=stop(a.code) && (stop(b.code) || t===a.time)
    // In den letzten 35 ms vor dem Kontakt darf der Restspalt nur
    // kontinuierlich schrumpfen. Kein Geschwindigkeitsrest nach der Freigabe.
    const limit=contact?0:stop(b.code)?Math.max(p.gap,24*smooth(clamp((b.time-t)/.035))):24
    rows.push({t,p,limit,contact,code:contact?a.code:f<.5?a.code:b.code})
  }
  return rows
}

// Exakter Schritt des gedämpften Federpendels bei konstantem Ziel (Intervallmitte).
// Zeitparameter = Zeit bis 90 % eines Sprungs bei kritischer Dämpfung.
function spring(ms,damping,dt) {
  const w=3890/ms, decay=Math.exp(-damping*w*dt)
  const r=w*Math.sqrt(Math.abs(1-damping*damping))
  const c=damping<=1?Math.cos(r*dt):Math.cosh(r*dt)
  const s=!r?dt:(damping<1?Math.sin(r*dt):Math.sinh(r*dt))/r
  return [decay*(c+damping*w*s),decay*s,-decay*w*w*s,decay*(c-damping*w*s)]
}

const bounds={gap:[0,24],round:[0,1],width:[-15,12],jawAngle:[0,.39]}

export function simulate(rows,settings=standard) {
  const result=[], velocity={}
  let last
  const impulse=new Map()
  for (const {t,p,limit,contact,code} of rows) {
    const goal={...p}
    const dt=t-(last?.t??0)
    const rate=settings.coupling/100
    const pose={...p}
    // Lippen ziehen am Kiefer, Kiefer und Mundwinkel an den Wangen.
    // Kopplung wirkt in gemeinsamen Modellkoordinaten, vor der räumlichen
    // Spannungsverteilung des Ghoul-Netzes.
    function move(keys,ms) {
      let m
      if (last && ms>0) {
        const id=ms+':'+dt.toFixed(8)
        m=impulse.get(id)
        if (!m) {
          m=spring(ms,settings.damping/100,dt)
          impulse.set(id,m)
        }
      }
      for (const key of keys) {
        let v=0, x=goal[key]
        if (m) {
          const center=(last.goal[key]+x)*.5
          const d=last.pose[key]-center, speed=velocity[key]
          x=center+m[0]*d+m[1]*speed
          v=m[2]*d+m[3]*speed
        }
        const range=bounds[key]
        if (range) {
          const bounded=clamp(x,range[0],key==='gap'?limit:range[1])
          if (x!==bounded || key==='gap' && contact) v=0
          x=bounded
        }
        pose[key]=x
        velocity[key]=v
      }
    }
    move(lips,settings.lips)
    goal.jawAngle=mix(p.jawAngle,pose.gap*.009,rate*.34)
    move(jaw,settings.jaw)
    for (const side of [-1,1]) {
      const prefix=side===-1?'left':'right'
      const x=side*(pose.width*.42-pose.round*3.2)+pose.jawSide*.32
      const y=pose.jawAngle*22+pose.tilt*side*.75-pose.corner
      goal[prefix+'X']=mix(p[prefix+'X'],x,rate)
      goal[prefix+'Y']=mix(p[prefix+'Y'],y,rate)
    }
    move(cheeks,settings.skin)
    last={t,pose,goal,contact,code}
    result.push(last)
  }
  return result
}

export function sample(track,time) {
  let lo=0, hi=track.length-1
  const t=clamp(time,0,track[hi].t)
  while (hi-lo>1) {
    const mid=(lo+hi)>>1
    if (track[mid].t<=t) lo=mid
    else hi=mid
  }
  const a=track[lo], b=track[hi]
  if (t===a.t || t===b.t) return t===a.t?a:b
  const f=(t-a.t)/(b.t-a.t)
  const keys=[...motion,...head]
  return {t,code:a.code,contact:a.contact && b.contact,goal:interpolate(a.goal,b.goal,f,keys),
    pose:interpolate(a.pose,b.pose,f,keys)}
}

export function skinPoints(p) {
  return cheeks.map(k=>p[k])
}
