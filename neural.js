// Model downloads are optional. Only the decoded samples are sent to this local worker.
const base='https://cdn.jsdelivr.net/gh/HAYMOHSEN/VoxMorph@e953fb0efbc4acd0a0f6c7115b58685596ad252d/';
const assets='https://raw.githubusercontent.com/HAYMOHSEN/VoxMorph/e953fb0efbc4acd0a0f6c7115b58685596ad252d/models/';
async function download(url){
  const response=await fetch(url);
  if(!response.ok) throw new Error('Download failed ('+response.status+').');
  return response.arrayBuffer();
}
async function verified(bytes,metadata){
  if(bytes.byteLength!==metadata.size) throw new Error('Incomplete model download.');
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
  if(Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')!==metadata.sha256)
    throw new Error('Model verification failed.');
  return new Uint8Array(bytes);
}
self.onmessage=async({data})=>{
  try{
    const report=status=>self.postMessage({status});
    report('Loading the local voice engine…');
    const {RvcEngine}=await import(base+'js/ai/rvc.js');
    const ort=await import('https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/ort.wasm.min.mjs');
    ort.env.wasm.numThreads=1;
    ort.env.wasm.wasmPaths='https://cdn.jsdelivr.net/npm/onnxruntime-web@1.22.0/dist/';
    const engine=new RvcEngine(ort);
    const manifest=JSON.parse(new TextDecoder().decode(await download(assets+'manifest.json')));
    const voice=manifest.voices.find(v=>v.id===data.voice);
    report('Loading the speech model (378 MB)…');
    const cv=manifest.engine.contentvec;
    await engine.loadContentVec(await verified(await download(cv.url),cv));
    const bytes=new Uint8Array(voice.size);
    let offset=0;
    for(const [index,part] of voice.parts.entries()){
      report('Loading voice part '+(index+1)+' of '+voice.parts.length+'…');
      const chunk=new Uint8Array(await download(new URL(part,assets)));
      bytes.set(chunk,offset);offset+=chunk.length;
    }
    await engine.loadVoice(await verified(bytes.buffer,voice),voice);
    const {audio}=await engine.convert(data.samples,data.rate,{f0Method:'yin',onProgress:(_,message)=>report('Rendering: '+message)});
    self.postMessage({audio},[audio.buffer]);
  }catch(error){self.postMessage({error:error.message||'Voice engine failed.'});}
};
