// Original synthetic voice profiles. Pitch is in semitones, tilt boosts high frequencies.
const profiles = {low:{pitch:-3,tilt:-0.45},bright:{pitch:3,tilt:0.55},radio:{pitch:-1,tilt:0.8}};
function cleanVoice(data, rate) {
  const block = Math.max(1,Math.round(rate*0.012));
  const levels = [];
  for(let i=0;i<data.length;i+=block){
    let sum=0;
    const end=Math.min(data.length,i+block);
    for(let j=i;j<end;j++) sum+=data[j]*data[j];
    levels.push(Math.sqrt(sum/(end-i)));
  }
  const ordered=levels.slice().sort((a,b)=>a-b);
  const floor=Math.min(0.025,ordered[Math.floor(ordered.length*0.15)]||0);
  const output=new Float32Array(data.length);
  const pole=Math.exp(-2*Math.PI*65/rate);
  let previous=0, high=0, gain=1;
  for(let i=0;i<data.length;i++){
    high=pole*(high+data[i]-previous);
    previous=data[i];
    const level=levels[Math.floor(i/block)];
    const target=Math.max(0.18,1-floor*0.9/(level+1e-6));
    gain+=(target-gain)*(target>gain?0.012:0.002);
    output[i]=high*gain;
  }
  return output;
}
function renderVoice(data,rate,profile){
  const {pitch,tilt}=profiles[profile];
  const ratio=2**(pitch/12),grain=Math.round(rate*0.055);
  const output=new Float32Array(data.length);
  let low=0;
  function sample(pos){
    const k=Math.floor(pos),frac=pos-k;
    return (data[k]||0)*(1-frac)+(data[k+1]||0)*frac;
  }
  for(let i=0;i<data.length;i++){
    const phase=(i%grain)/grain;
    const other=(phase+0.5)%1;
    const weight=Math.sin(Math.PI*phase)**2;
    const a=sample(i+(ratio-1)*(phase-0.5)*grain);
    const b=sample(i+(ratio-1)*(other-0.5)*grain);
    const value=weight*a+(1-weight)*b;
    low+=0.12*(value-low);
    const shaped=value+tilt*(value-low);
    output[i]=profile==='radio'?Math.tanh(2.2*shaped)/1.5:shaped;
  }
  return output;
}
function wav(data,rate){
  const buf=new ArrayBuffer(44+data.length*2),view=new DataView(buf);
  const tag=(pos,s)=>[...s].forEach((c,i)=>view.setUint8(pos+i,c.charCodeAt(0)));
  tag(0,'RIFF');view.setUint32(4,buf.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');
  view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
  view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);
  view.setUint16(32,2,true);view.setUint16(34,16,true);tag(36,'data');view.setUint32(40,data.length*2,true);
  for(let i=0;i<data.length;i++) view.setInt16(44+i*2,Math.round(Math.max(-1,Math.min(1,data[i]))*32767),true);
  return new Blob([buf],{type:'audio/wav'});
}
