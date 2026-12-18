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
function reset(){
  results.hidden=true;render.disabled=!clip.files.length;
  statusLine.textContent=render.disabled?'Choose a file to begin.':'Ready to render.';
}
clip.onchange=()=>{
  reset();
  if(clip.files.length){media('original',clip.files[0]);byId('original').hidden=false;}
};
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
  const file=clip.files[0];
  if(!file)return;
  clip.disabled=voice.disabled=render.disabled=true;results.hidden=true;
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
  finally{clip.disabled=voice.disabled=render.disabled=false;if(context)await context.close();}
};
