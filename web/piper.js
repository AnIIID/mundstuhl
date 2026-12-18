'use strict'
const base='/_tools/piper/',deps=base+'node_modules/'
const ortDir=deps+'onnxruntime-web/dist/',phones=deps+'@diffusionstudio/piper-wasm/build/'
importScripts(ortDir+'ort.wasm.min.js',phones+'piper_phonemize.js')
let session,config,engine,symbols,uses=0
const model=base+'de_DE-thorsten-low.onnx'
async function init(onlyPhones){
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
 if(onlyPhones||session)return
 ort.env.wasm.numThreads=1
 ort.env.wasm.wasmPaths=ortDir
 const timed='/_tools/phonetik/thorsten.onnx'
 const available=await fetch(timed,{method:'HEAD'}).then(r=>r.ok,()=>false)
 session=await ort.InferenceSession.create(available?timed:model,{executionProviders:['wasm']})
}
async function synth(){
 const map=config.phoneme_id_map
 const ids=[...map['^'],...map._]
 for(const c of symbols)ids.push(...map[c],...map._)
 ids.push(...map['$'])
 const cfg=config.inference
 const outputs=await session.run({
  input:new ort.Tensor('int64',ids,[1,ids.length]),
  input_lengths:new ort.Tensor('int64',[ids.length]),
  scales:new ort.Tensor('float32',[cfg.noise_scale,cfg.length_scale,cfg.noise_w])
 })
 const samples=outputs.output.data
 const frames=outputs['/Ceil_output_0']?.data
 const durations=[]
 if(frames?.length===ids.length){
  // Identische Grenzen wie beim Offline-Training, ein Schritt = 256 Samples.
  let edge=frames[0]+frames[1],last=0
  for(let i=2;i<frames.length-1;i+=2){
   edge+=frames[i]+frames[i+1]
   const end=i===frames.length-3?edge+frames.at(-1):edge-frames[i+1]/2
   durations.push((end-last)*256/config.audio.sample_rate)
   last=end
  }
  if(last*256!==samples.length)durations.length=0
 }
 return {samples,durations,rate:config.audio.sample_rate}
}
let queue=Promise.resolve()
onmessage=({data:{id,text,onlyPhones}})=>{
 queue=queue.then(async()=>{
  await init(onlyPhones)
  symbols=null
  if(text){
   uses++
   engine.callMain(['-l',config.espeak.voice,'--input',JSON.stringify([{text}]),'--espeak_data','/espeak-ng-data'])
   if(!symbols?.length)throw Error('Keine Laute erkannt')
  }
  const audio=text&&!onlyPhones?await synth():{}
  postMessage({id,symbols,ready:!!session,...audio})
 }).catch(e=>{engine=null;postMessage({id,error:String(e)})})
}
