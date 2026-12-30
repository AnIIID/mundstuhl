'use strict'
const base='/_tools/piper/',deps=base+'node_modules/'
const ortDir=deps+'onnxruntime-web/dist/',phones=deps+'@diffusionstudio/piper-wasm/build/'
importScripts(ortDir+'ort.wasm.min.js',phones+'piper_phonemize.js')
let session,highSession,config,engine,symbols,uses=0
const model=base+'de_DE-thorsten-low.onnx'
async function init(onlyPhones,high){
 config??=await (await fetch(model+'.json')).json()
 // callMain behält Speicher. Bei langen Texten nur den kleinen
 // Phonemwandler erneuern, das Sprachmodell bleibt geladen.
 if(!engine||uses>=40){
  engine=await createPiperPhonemize({noInitialRun:true,locateFile:file=>phones+file,
   print:line=>{
    symbols=[...JSON.parse(line).phonemes.join('').normalize('NFC')]
     .filter(c=>config.phoneme_id_map[c])
   }})
  uses=0
 }
 if(onlyPhones||(high?highSession:session))return
 ort.env.wasm.numThreads=1
 ort.env.wasm.wasmPaths=ortDir
 if(high){
  highSession=await ort.InferenceSession.create('/_tools/phonetik/thorsten-high.onnx',{executionProviders:['wasm']})
  return
 }
 const timed='/_tools/phonetik/thorsten.onnx'
 const available=await fetch(timed,{method:'HEAD'}).then(r=>r.ok,()=>false)
 session=await ort.InferenceSession.create(available?timed:model,{executionProviders:['wasm']})
}
function thorstenIds(symbols,map,high){
 const ids=[...map['^'],...map._]
 // eSpeak liefert c + kombinierende Cedille. Low kennt nur das c,
 // High beide IDs. Für die Mundspur bleibt ç ein einzelner Laut.
 const starts=[]
 for(const c of symbols){
  starts.push(ids.length)
  if(c==='ç'){
   ids.push(...map.c,...map._)
   if(high)ids.push(140,...map._) // U+0327 in de_DE-thorsten-high
  }else ids.push(...map[c],...map._)
 }
 ids.push(...map['$'])
 return {ids,starts}
}
async function synth(clear,high){
 const rate=high?22050:config.audio.sample_rate
 const map=config.phoneme_id_map
 const {ids,starts}=thorstenIds(symbols,map,high)
 const cfg=config.inference
 const outputs=await (high?highSession:session).run({
  input:new ort.Tensor('int64',ids,[1,ids.length]),
  input_lengths:new ort.Tensor('int64',[ids.length]),
  scales:new ort.Tensor('float32',clear?[.50,1.14,.35]:[cfg.noise_scale,cfg.length_scale,cfg.noise_w])
 })
 const samples=outputs.output.data
 const frames=outputs['/Ceil_output_0']?.data
 const durations=[]
 if(frames?.length===ids.length){
  // Identische Grenzen wie beim Offline-Training, ein Schritt = 256 Samples.
  let edge=frames[0]+frames[1],last=0
  for(const [index,start] of starts.entries()){
   const i=(starts[index+1]??ids.length-1)-2
   for(let j=start;j<=i;j+=2)edge+=frames[j]+frames[j+1]
   const end=i===frames.length-3?edge+frames.at(-1):edge-frames[i+1]/2
   durations.push((end-last)*256/rate)
   last=end
  }
  if(last*256!==samples.length)durations.length=0
 }
 // Nur langes ɛː dehnen. In der Vokalmitte eine passende Anzahl
 // Schwingungen wiederholen und über 12 ms weich überblenden.
 return stretchAe(samples,durations,rate,symbols)
}
function stretchAe(samples,durations,rate,phones){
 let time=0
 const fade=Math.round(rate*.012)
 for(let i=0;i<durations.length;i++){
  const start=Math.round(time*rate)
  time+=durations[i]
  if(phones[i]!=='ɛ'||phones[i+1]!=='ː')continue
  const length=Math.round((durations[i]+durations[i+1])*rate)
  const target=Math.min(length*.28,rate*.045)
  if(length<rate*.065||start+length>samples.length)continue
  const cut=start+Math.floor((length+target-fade)/2)
  let best=Infinity,extra=0
  for(let n=Math.round(target-rate*.005);n<=target+rate*.005;n++){
   let error=0
   for(let j=cut;j<cut+fade;j++)error+=(samples[j]-samples[j-n])**2
   if(error<best){best=error;extra=n}
  }
  const out=new Float32Array(samples.length+extra)
  out.set(samples.subarray(0,cut))
  out.set(samples.subarray(cut-extra),cut)
  for(let j=0;j<fade;j++){
   const mix=j/(fade-1)
   out[cut+j]=samples[cut+j]*(1-mix)+out[cut+j]*mix
  }
  samples=out
  durations[i]+=extra/rate
  time+=extra/rate
 }
 return {samples,durations,rate}
}
let queue=Promise.resolve()
onmessage=({data:{id,text,onlyPhones,clear,high}})=>{
 queue=queue.then(async()=>{
  await init(onlyPhones,high)
  symbols=null
  if(text){
   uses++
   engine.callMain(['-l',config.espeak.voice,'--input',JSON.stringify([{text}]),'--espeak_data','/espeak-ng-data'])
   if(!symbols?.length)throw Error('Keine Laute erkannt')
  }
  const audio=text&&!onlyPhones?await synth(clear,high):{}
  postMessage({id,symbols,ready:!!(session||highSession),...audio})
 }).catch(e=>{engine=null;postMessage({id,error:String(e)})})
}
