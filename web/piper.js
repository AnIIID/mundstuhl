'use strict'
const base='/_tools/piper/',deps=base+'node_modules/'
const ortDir=deps+'onnxruntime-web/dist/',phones=deps+'@diffusionstudio/piper-wasm/build/'
importScripts(ortDir+'ort.wasm.min.js',phones+'piper_phonemize.js')
let session,config,phonemes,engine
async function init(){
 ort.env.wasm.numThreads=1
 ort.env.wasm.wasmPaths=ortDir
 const model=base+'de_DE-thorsten-low.onnx'
 config=await (await fetch(model+'.json')).json()
 ;[session,engine]=await Promise.all([
  ort.InferenceSession.create(model,{executionProviders:['wasm']}),
  createPiperPhonemize({noInitialRun:true,locateFile:file=>phones+file,
   print:line=>{const map=config.phoneme_id_map
    const symbols=JSON.parse(line).phonemes.join('').normalize('NFC')
    phonemes=[...map['^'],...map._]
    for(const c of symbols)if(map[c])phonemes.push(...map[c],...map._)
    phonemes.push(...map['$'])}})
 ])
}
async function synth(text){
 phonemes=null
 engine.callMain(['-l',config.espeak.voice,'--input',JSON.stringify([{text}]),'--espeak_data','/espeak-ng-data'])
 if(!phonemes?.length)throw Error('Keine Laute erkannt')
 const cfg=config.inference
 const {output}=await session.run({
  input:new ort.Tensor('int64',phonemes,[1,phonemes.length]),
  input_lengths:new ort.Tensor('int64',[phonemes.length]),
  scales:new ort.Tensor('float32',[cfg.noise_scale,cfg.length_scale,cfg.noise_w])
 })
 return output.data
}
let queue=Promise.resolve()
onmessage=({data:{id,text}})=>{
 queue=queue.then(async()=>{
  if(!session)await init()
  const samples=text?await synth(text):null
  postMessage({id,samples,rate:config.audio.sample_rate})
 }).catch(e=>postMessage({id,error:String(e)}))
}
