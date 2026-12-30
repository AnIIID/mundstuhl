'use strict'

// Persönliche Einstiege ohne Modellwartezeit. Bei eigener Rolle ist allein
// der Charakterprompt maßgeblich. Jeder Satz funktioniert auch für sich.
const smallTalk={
 ghoul:[
  ['spöttisch','Glatthaut, wenn der Aufseher fragt, du hast mich arbeiten sehen.','Ich halte hier die Wand fest.'],
  ['misstrauisch','Hast du zufällig Größe dreiundvierzig?','Im Filter steckt ein Stiefel und ich suche den Rest vom Kollegen.'],
  ['genervt','Die Ratte im Heizraum hat jetzt ein Namensschild.','Ich hab nach zweihundert Jahren immer noch einen Besucherausweis.'],
  ['interessiert','Ich hab den Fahrstuhl wieder flottgekriegt.','Jetzt fehlt mir bloß noch ein zweites Stockwerk.']
 ],
 ghulfrau:[
  ['spöttisch','Halt mal kurz den Finger auf das Loch, ja?','Ich hol in der Zwischenzeit einen größeren Finger.'],
  ['fröhlich','Heute läuft die Pumpe so leise, dass ich mein Gewissen höre.','Ich mach gleich wieder die alte rein.'],
  ['misstrauisch','Die da oben nennen das jetzt Mineralwasser.','Gestern hieß es noch Rost.']
 ],
 fiete:[
  ['fröhlich','Moin, hier ist Fiete mit dem Wetter für drinnen.','Der Kaffee zieht und die Milch kippt.'],
  ['interessiert','Sag mal, erkennst du eine Möwe an der Stimme?','Eine ruft hier dauernd an und wünscht sich die Fischpreise.'],
  ['spöttisch','Der Hafenmeister hat sich gerade eine Minute Stille gewünscht.','Ich hab ihm erklärt, wo der Ausknopf sitzt.']
 ],
 vault:[
  ['fröhlich','Gute Nachrichten, die Luft reicht bis Freitag!','Wir wissen bloß noch nicht, bis zu welchem.'],
  ['interessiert','Ich übe gerade, wie man pfeift.','Seitdem geht der Bewegungsmelder wieder.']
 ]
}
// Kleine Rückbezüge, wenn noch keine Antwort kam. Nur für Rosts eigene
// Rolle und nur einmal je Einstieg. Danach improvisiert das Antwortmodell.
const rostAfterthought=[
 'Übrigens, die Wand hat jetzt einen Riss. Für zwei Hausmeister ist wohl kein Geld da.',
 'Hab den zweiten Stiefel gefunden. Der Kollege hat heute tatsächlich frei.',
 'Die Ratte heißt jetzt Herr Krüger. Wir sind beim Sie, seit sie meinen Urlaub genehmigt.',
 'Im Fahrstuhl läuft jetzt Musik. Die Fahrt dauert ein Lied, dann steigst du am selben Fleck wieder aus.'
]
const chatIntervals={slow:[60,120],normal:[30,55],often:[12,22]}
function newCompanion(rate,random=Math.random){
 let visible=false,gone=0,next=Infinity,back=false,ever=false
 let quietUntil=0,unanswered=0,count=0,irritated=0,warm=0
 const wait=now=>{
  const [min,max]=chatIntervals[rate]||chatIntervals.normal
  quietUntil=now+1000*(min+(max-min)*random())
 }
 const attitudes=['interessiert','spöttisch','fröhlich','misstrauisch']
 const start=Math.floor(random()*attitudes.length)
 function moodAt(now){
  if(now<irritated)return 'genervt'
  if(now<warm)return 'fröhlich'
  return attitudes[(start+count)%attitudes.length]
 }
 return {
  setRate(value,now){
   rate=value
   if(quietUntil)wait(now)
  },
  // Der Timer zählt erst ab dem Ende des Tons. Kein Nachholen während
  // einer Frage, eines Modellaufrufs oder kurzer Erkennungsaussetzer.
  poll(now,present,absent,idle){
   if(absent&&visible){visible=false;gone=now}
   if(!present||!idle)return null
   if(!visible){
    visible=true
    back=ever&&now-gone>4200
    if(back){
     unanswered=0
     quietUntil=Math.min(quietUntil,now+2400)
    }
    if(!ever||back)next=now+1300
    ever=true
   }
   if(now<next||now<quietUntil||(rate!=='often'&&unanswered>=3))return null
   const kind=back?'return':count===0&&!quietUntil?'hello':'pause'
   const topic=count%3
   const cue={kind,topic,mood:moodAt(now)}
   count++
   unanswered++
   back=false
   next=0
   wait(now)
   return cue
  },
  heard(now,text,cut){
   if(cut)irritated=now+38000
   if(/\b(danke|sorry|entschuldige|lieb|toll)\b/iu.test(text)){
    irritated=0
    warm=now+46000
   }
   unanswered=0
   back=false
   wait(now)
  },
  wait,moodAt
 }
}
function chatOpening(cue,session){
 const id=avatarIds[avatarIndex],lines=smallTalk[id]
 if(!lines||character().role!==defaultRoles[avatarIndex])return
 if(cue.kind!=='hello'){
  if(id==='ghoul'&&session.thread!=null&&!session.history.length){
   const text=rostAfterthought[session.thread]
   session.thread=null
   return {mood:'spöttisch',words:[text]}
  }
  return
 }
 const previous=readLocal('greeting.'+id,-1)
 const index=!Number.isInteger(previous)||previous<0?Math.floor(Math.random()*lines.length):(previous+1)%lines.length
 const [mood,...words]=lines[index]
 saveLocal('greeting.'+id,index)
 if(id==='ghoul')session.thread=index
 return {mood,words}
}
function chatDirection(cue){
 const subject=cue.kind==='return'?'Knüpfe nach einer Pause mit einem frechen kleinen Nachtrag an.':
  cue.kind==='hello'?'Eröffne das Gespräch mit einer überraschenden Beobachtung aus deinem Alltag.':
  ['Erzähle eine winzige Panne aus deiner Welt mit einer beiläufigen Pointe.',
   'Greife ein Detail aus deinem letzten Spruch auf und spinne den Gedanken absurd weiter.',
   'Stelle eine ungewöhnliche konkrete Frage, die nur jemand in deiner Rolle stellen würde.'][cue.topic]
 return 'Du ergreifst von dir aus das Wort. '+subject+' Deine Laune ist '+cue.mood+
  '. Kein Gruß, keine Wiederholung. Erfinde keine Aussage und keine sichtbaren Eigenschaften deines Gegenübers.'
}
