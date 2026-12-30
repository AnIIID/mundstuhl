// Nur lokale Assets. Pro Bild verlassen zwei Augenpunkte den Worker.
importScripts('nora.js?v=4')
let tracker
onmessage=async ({data:frame})=>{
 try{
  if(!frame){
   tracker=(await openTracker(false,true)).tracker
   postMessage('bereit')
   return
  }
  const face=tracker.detect(frame).faceLandmarks[0]
  postMessage(face?[face[468]??face[33],face[473]??face[263]]:null)
 }catch{postMessage('fehler')}
 finally{frame?.close()}
}
