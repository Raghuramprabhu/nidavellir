const byId=id=>document.getElementById(id);
const clip=byId('clip'),voice=byId('voice'),render=byId('render'),results=byId('results');
const statusLine=byId('status');
const urls=new Map();
function media(id,blob){
  const player=byId(id);
  player.pause();
  if(urls.has(id)) URL.revokeObjectURL(urls.get(id));
  const url=URL.createObjectURL(blob);
  urls.set(id,url);player.src=url;
  return url;
}
const record=byId('record'),micStatus=byId('micStatus');
const canRecord=Boolean(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
let source=null;
let recorder=null;
record.disabled=!canRecord;
if(!canRecord) micStatus.textContent='Microphone recording is unavailable in this browser. You can choose an audio file below.';
function useSource(blob){
  source=blob;
  media('original',blob);
  byId('original').hidden=false;
  reset();
}
function reset(){
  results.hidden=true;render.disabled=!source;
  statusLine.textContent=render.disabled?'Record a take or choose a file to begin.':'Ready to render.';
}
clip.onchange=()=>{
  if(clip.files[0]){
    useSource(clip.files[0]);
    if(canRecord) micStatus.textContent='';
  }
};
record.onclick=async()=>{
  if(recorder){
    record.disabled=true;
    if(recorder.state!=='inactive') recorder.stop();
    return;
  }
  record.disabled=clip.disabled=voice.disabled=render.disabled=true;
  for(const id of ['original','clean','out']) byId(id).pause();
  micStatus.textContent='Waiting for microphone permission…';
  let stream;
  function finish(message){
    if(stream) stream.getTracks().forEach(track=>track.stop());
    recorder=null;
    record.textContent='Record with microphone';
    clip.disabled=voice.disabled=record.disabled=false;
    render.disabled=!source;
    micStatus.textContent=message;
  }
  try{
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    const take=new MediaRecorder(stream);
    const chunks=[];
    recorder=take;
    take.ondataavailable=event=>{if(event.data.size) chunks.push(event.data);};
    take.onerror=()=>{
      take.onstop=null;
      finish('Recording interrupted. Please try again or choose a file.');
    };
    take.onstop=()=>{
      const blob=new Blob(chunks,{type:take.mimeType||chunks[0]?.type||''});
      if(blob.size){
        clip.value='';
        useSource(blob);
        finish('Take ready to preview.');
      }else finish('No audio captured. Please try again.');
    };
    take.start();
    record.textContent='Stop recording';
    micStatus.textContent='Recording…';
    record.disabled=false;
  }catch(error){
    finish(error.name==='NotAllowedError'?'Microphone access was denied. Allow microphone access in your browser or choose a file.':'Microphone unavailable. Try again or choose a file.');
  }
};
window.addEventListener('pagehide',()=>{
  if(recorder?.state==='recording') recorder.stop();
});
voice.onchange=reset;
function neuralVoice(samples,rate,voice){
  return new Promise((resolve,reject)=>{
    const worker=new Worker('neural.js',{type:'module'});
    worker.onerror=()=>{worker.terminate();reject(new Error('Voice worker stopped. Try a short clip on a desktop browser.'));};
    worker.onmessage=({data})=>{
      if(data.status){statusLine.textContent=data.status;return;}
      worker.terminate();
      if(data.error) reject(new Error(data.error)); else resolve(data.audio);
    };
    worker.postMessage({samples,rate,voice},[samples.buffer]);
  });
}
render.onclick=async()=>{
  const file=source;
  if(!file)return;
  record.disabled=clip.disabled=voice.disabled=render.disabled=true;results.hidden=true;
  statusLine.textContent='Processing on this device…';
  let context;
  try{
    context=new (window.AudioContext||window.webkitAudioContext)();
    const decoded=await context.decodeAudioData(await file.arrayBuffer());
    const mono=new Float32Array(decoded.length);
    for(let channel=0;channel<decoded.numberOfChannels;channel++){
      const values=decoded.getChannelData(channel);
      for(let i=0;i<mono.length;i++) mono[i]+=values[i]/decoded.numberOfChannels;
    }
    const cleaned=cleanVoice(mono,decoded.sampleRate);
    media('clean',wav(cleaned,decoded.sampleRate));
    const output=profiles[voice.value] ? renderVoice(cleaned,decoded.sampleRate,voice.value) : await neuralVoice(cleaned,decoded.sampleRate,voice.value);
    byId('save').href=media('out',wav(output,decoded.sampleRate));
    results.hidden=false;statusLine.textContent='Ready. Compare the takes below.';
  }catch(error){statusLine.textContent='Could not render: '+error.message;}
  finally{record.disabled=!canRecord;clip.disabled=voice.disabled=render.disabled=false;if(context)await context.close();}
};
