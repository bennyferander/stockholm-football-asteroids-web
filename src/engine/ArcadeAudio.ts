import type {GameEvent,Phase} from './types';

type AudioWindow=Window&{webkitAudioContext?:typeof AudioContext};

/** Small oscillator patches inspired by the dry, electronic sound of a 1979 vector arcade cabinet. */
export class ArcadeAudio {
  enabled=true;
  private context?:AudioContext;
  private noiseBuffer?:AudioBuffer;
  private thrustOsc?:OscillatorNode;
  private thrustGain?:GainNode;
  private saucerOsc?:OscillatorNode;
  private saucerGain?:GainNode;
  private beatClock=0;
  private saucerClock=0;
  private saucerPitch=0;

  async unlock(){
    if(!this.enabled)return;
    if(!this.context){const Ctx=window.AudioContext||(window as AudioWindow).webkitAudioContext;if(!Ctx)return;this.context=new Ctx();this.noiseBuffer=this.makeNoiseBuffer(this.context)}
    if(this.context.state==='suspended')await this.context.resume();
  }

  setEnabled(enabled:boolean){this.enabled=enabled;if(!enabled){this.stopThrust();this.stopSaucer()}}

  update(dt:number,phase:Phase,rocks:number,thrusting:boolean,saucerActive:boolean){
    if(!this.enabled||!this.context||this.context.state!=='running'){this.stopThrust();this.stopSaucer();return}
    if(phase!=='playing'){this.stopThrust();this.stopSaucer();this.beatClock=0;this.saucerClock=0;return}
    if(thrusting)this.startThrust();else this.stopThrust();
    if(saucerActive)this.updateSaucerTone(dt);else this.stopSaucer();
    this.beatClock+=dt;const interval=Math.min(1.15,.22+rocks*.09);
    if(this.beatClock>=interval){this.beatClock-=interval;this.heartbeat()}
  }

  play(event:GameEvent){
    const c=this.context;if(!this.enabled||!c||c.state!=='running')return;
    switch(event){
      case 'start':this.tones([440,660],.22,.045);break;
      case 'shot':this.sweep(1120,230,.105,.095,'square');break;
      case 'rock-large':this.noise(.22,.11,780,90);break;
      case 'rock-medium':this.noise(.15,.085,1120,140);break;
      case 'rock-small':this.noise(.09,.065,1700,260);break;
      case 'saucer-spawn':this.saucerClock=0;break;
      case 'saucer-shot':this.sweep(760,330,.16,.065,'square');break;
      case 'saucer-destroyed':this.noise(.34,.15,950,75);break;
      case 'hyperspace':this.tones([960,320,740],.22,.06);break;
      case 'ship-hit':this.noise(.52,.19,560,65);this.sweep(220,42,.62,.1,'sawtooth');break;
      case 'extra-life':this.tones([660,990],.28,.055);break;
      case 'game-over':this.sweep(180,32,1.25,.13,'sawtooth');break;
    }
  }

  dispose(){this.stopThrust();this.stopSaucer();void this.context?.close();this.context=undefined;this.noiseBuffer=undefined}

  private startThrust(){
    if(this.thrustOsc||!this.context)return;const c=this.context,o=c.createOscillator(),filter=c.createBiquadFilter(),g=c.createGain();
    o.type='sawtooth';o.frequency.setValueAtTime(92,c.currentTime);filter.type='lowpass';filter.frequency.value=210;g.gain.setValueAtTime(.001,c.currentTime);g.gain.exponentialRampToValueAtTime(.04,c.currentTime+.07);o.connect(filter).connect(g).connect(c.destination);o.onended=()=>{o.disconnect();filter.disconnect();g.disconnect()};o.start();this.thrustOsc=o;this.thrustGain=g;
  }

  private stopThrust(){
    const c=this.context,g=this.thrustGain,o=this.thrustOsc;if(!c||!g||!o)return;this.thrustGain=undefined;this.thrustOsc=undefined;const now=c.currentTime;g.gain.cancelScheduledValues(now);g.gain.setTargetAtTime(.001,now,.025);o.stop(now+.12);
  }

  private updateSaucerTone(dt:number){
    if(!this.context)return;
    if(!this.saucerOsc){const c=this.context,o=c.createOscillator(),g=c.createGain();o.type='square';o.frequency.value=310;g.gain.setValueAtTime(.001,c.currentTime);g.gain.linearRampToValueAtTime(.018,c.currentTime+.1);o.connect(g).connect(c.destination);o.start();this.saucerOsc=o;this.saucerGain=g;this.saucerClock=0;this.saucerPitch=0}
    this.saucerClock+=dt;if(this.saucerClock>=.22){this.saucerClock-=.22;this.saucerPitch^=1;this.saucerOsc.frequency.setTargetAtTime(this.saucerPitch?390:310,this.context.currentTime,.018)}
  }

  private stopSaucer(){
    const c=this.context,g=this.saucerGain,o=this.saucerOsc;if(!c||!g||!o)return;this.saucerGain=undefined;this.saucerOsc=undefined;const now=c.currentTime;g.gain.setTargetAtTime(.001,now,.025);o.onended=()=>{o.disconnect();g.disconnect()};o.stop(now+.12);
  }

  private heartbeat(){
    const c=this.context;if(!c)return;const start=c.currentTime;
    for(let i=0;i<2;i++){const o=c.createOscillator(),g=c.createGain(),at=start+i*.105;o.type='sine';o.frequency.setValueAtTime(i?58:72,at);g.gain.setValueAtTime(.001,at);g.gain.linearRampToValueAtTime(.06,at+.012);g.gain.exponentialRampToValueAtTime(.001,at+.085);o.connect(g).connect(c.destination);o.onended=()=>{o.disconnect();g.disconnect()};o.start(at);o.stop(at+.09)}
  }

  private tones(frequencies:number[],duration:number,volume:number){
    const c=this.context;if(!c)return;const step=duration/frequencies.length;
    frequencies.forEach((frequency,index)=>{const at=c.currentTime+index*step,o=c.createOscillator(),g=c.createGain();o.type='square';o.frequency.setValueAtTime(frequency,at);g.gain.setValueAtTime(.001,at);g.gain.linearRampToValueAtTime(volume,at+.008);g.gain.exponentialRampToValueAtTime(.001,at+step*.85);o.connect(g).connect(c.destination);o.onended=()=>{o.disconnect();g.disconnect()};o.start(at);o.stop(at+step)})
  }

  private sweep(from:number,to:number,duration:number,volume:number,type:OscillatorType){
    const c=this.context;if(!c)return;const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(from,c.currentTime);o.frequency.exponentialRampToValueAtTime(to,c.currentTime+duration);g.gain.setValueAtTime(volume,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+duration);o.connect(g).connect(c.destination);o.onended=()=>{o.disconnect();g.disconnect()};o.start();o.stop(c.currentTime+duration+.02);
  }

  private noise(duration:number,volume:number,cutoff:number,to:number){
    const c=this.context,buffer=this.noiseBuffer;if(!c||!buffer)return;const source=c.createBufferSource(),filter=c.createBiquadFilter(),g=c.createGain();source.buffer=buffer;filter.type='lowpass';filter.frequency.setValueAtTime(cutoff,c.currentTime);filter.frequency.exponentialRampToValueAtTime(to,c.currentTime+duration);g.gain.setValueAtTime(volume,c.currentTime);g.gain.exponentialRampToValueAtTime(.001,c.currentTime+duration);source.connect(filter).connect(g).connect(c.destination);source.onended=()=>{source.disconnect();filter.disconnect();g.disconnect()};source.start(0,0,duration);
  }

  private makeNoiseBuffer(c:AudioContext){const buffer=c.createBuffer(1,c.sampleRate,c.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;return buffer}
}
