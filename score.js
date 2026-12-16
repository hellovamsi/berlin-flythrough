// Spree variations. Synthesized stereo soundtrack, shared by Node and the browser worker.
// All cues run on the camera clock. Render the whole piece before slicing any excerpt.
function compose(rate = 44100, { record, events } = {}) {
  const N = 94 * rate;
  const left = new Float32Array(N), right = new Float32Array(N);
  const { sin, exp, tanh, min, max, floor, PI } = Math;
  const tau = 2 * PI;
  let seed = 120619;
  const noise = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 2147483648 - 1;
  const hz = key => 440 * 2 ** ((key - 69) / 12);
  const fade = x => min(1, max(0, x));
  const wave = x => 2 * (x - floor(x + .5));
  const bank = new Map();

  // Cache sustained tones, then give individual notes their own envelopes and placement.
  function sample(type, key) {
    const id = type + key;
    if (bank.has(id)) return bank.get(id);
    const f = hz(key);
    const span = { piano: 4, strings: 3, pad: 2.5, kick: .52, hard: .37, snare: .39,
      hat: .34, bass: .66, lead: 1.5, rave: .75, crash: 2.5 }[type];
    const data = new Float32Array(Math.ceil(span * rate));
    let last = 0, filter = 0, tone = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i/rate, p = t*f, a = tau*p;
      const n = noise(), high = n-last;
      last = n;
      let v;
      switch (type) {
        case 'piano': {
          // A pair of slightly detuned strings with stiffer, faster-decaying upper partials.
          const k = .0011 + f*.0000007;
          v = .56*sin(a) + .42*sin(a*(1+k)) + .38*sin(2.0006*a)*exp(-1.7*t)
            + .21*sin(3.002*a)*exp(-2.8*t) + .13*sin(4.005*a)*exp(-4*t)
            + (.12*sin(5.013*a) + .07*sin(7.026*a) + .04*n)*exp(-14*t);
          v *= fade(t*340)*exp(-t*(.82+f*.00195));
          break;
        }
        case 'strings': {
          const phase = a + .31*sin(32*t+key) * fade(t*2);
          v = 0;
          for (let h=1; h<=8; h++) {
            v += (sin(h*phase) + sin(h*(a*1.003+.23*sin(36*t))) + sin(h*(a*.996+.19*sin(31*t)))) / (3*h);
          }
          v *= fade(t/.31)*(.81+.19*sin(t*3));
          break;
        }
        case 'pad':
          v=(wave(p*.992)+wave(p*1.006)+wave(p+.26)+.5*wave(p*2.013))*.58;
          filter += .135*(v-filter);
          v=filter*fade(t*11);
          break;
        case 'bass':
          v=tanh(1.45*sin(a)+.54*sin(2*a)+.24*sin(3*a)*exp(-7*t))*fade(180*t);
          break;
        case 'lead':
          v=.58*sin(a+.82*exp(-8*t)*sin(2*a))+.24*sin(2.003*a)+.24*wave(p*.996)+.21*wave(p*1.007);
          filter += .38*(v-filter);
          v=filter*exp(-2.2*t)*fade(130*t);
          break;
        case 'kick':
          v=(sin(tau*(51*t+2.85*(1-exp(-49*t))))+.3*high*exp(-160*t))*exp(-9*t);
          v=tanh(1.5*v);
          break;
        case 'hard': {
          // Sweeping click, distorted pitched tail and a separate, clean sub.
          const phase=tau*(f*t+3.45*(1-exp(-58*t))+1.53*(1-exp(-12*t)));
          const punch=sin(phase)+.29*sin(phase*2+.3)+.2*sin(phase*3.01)*exp(-5*t);
          const tail=fade((t-.023)*28);
          const gnarl=sin(phase*4+.9*sin(phase*2))+sin(phase*7)*.49;
          const grit=tanh((5.9+1.6*sin(38*t))*(punch+tail*gnarl*.62) + high*exp(-150*t));
          filter+=.47*(grit-filter);
          v=(.69*filter+.54*sin(phase)+.35*high*exp(-94*t))*exp(-1.25*t)*fade((.34-t)*18);
          break;
        }
        case 'snare':
          filter+=.56*(n-filter);
          v=.69*sin(tau*(184*t+.68*(1-exp(-60*t))))*exp(-30*t)
            + (n-filter)*(.8*exp(-14*t)+.43*exp(-80*(t%.012))*fade((.05-t)*100));
          break;
        case 'hat':
          v=high*exp(key===1?-17*t:-58*t);
          break;
        case 'crash':
          v=(high*.53+n*.36)*exp(-2.9*t);
          break;
        case 'rave':
          v=.4*(wave(p)+wave(p*1.012)+wave(p*.989)+wave(p*1.995)+wave(p*2.009));
          filter+=(.09+.59*exp(-9*t))*(v-filter);
          tone+=.52*(filter-tone);
          v=tanh(tone*2.3)*fade(t*200)*exp(-3.2*t);
          break;
      }
      data[i]=v;
    }
    bank.set(id,data);
    return data;
  }

  function play(type, time, key, length, volume, pan=0, release=.025) {
    record?.({type,time,key,length,volume,pan,release,seed:bank.has(type+key)?undefined:seed});
    const data=sample(type,key);
    const start=Math.round(time*rate), count=min(data.length,Math.round(length*rate),N-start);
    const l=volume*Math.sqrt(1-pan), r=volume*Math.sqrt(1+pan);
    for(let i=0;i<count;i++){
      const v=data[i]*fade((count-i)/(rate*release));
      left[start+i]+=l*v;
      right[start+i]+=r*v;
    }
  }

  function lift(length, end) {
    record?.({type:'lift',time:end-length,length,seed});
    let lp=0;
    const size=Math.round(length*rate);
    for(let i=0;i<size;i++){
      const j=Math.round(end*rate)-size+i;
      const u=i/size;
      lp+=(noise()-lp)*(.015+.5*u*u*u);
      left[j]+=lp*.22*u;right[j+49]+=lp*.16*u;
    }
  }

  if (events) {
    // Restore the noise generator at each new sound, including the transitions.
    for (const event of events) {
      const {type,time,key,length,volume,pan,release} = event;
      if (event.seed !== undefined) seed = event.seed;
      if (type === 'lift') lift(length, time + length);
      else play(type,time,key,length,volume,pan,release);
    }
  } else {
    // I. Morning, 90 BPM in 3/4. Broken chords under a right-hand melody.
    const harmony=[
      [38,45,53,57,62],[34,41,53,58,62],[41,48,53,57,60],[36,43,52,55,60],
      [31,43,50,58,62],[38,45,53,57,62],[33,40,52,55,61],[33,45,52,57,61],
      [38,45,53,57,62],[36,43,52,55,60],[34,41,53,58,62],[41,48,53,57,60],
      [31,43,50,58,62],[33,40,52,57,61],[38,45,53,57,62],[36,43,52,55,60]
    ];
    // Melody durations in eighth notes.
    const theme=[
      [[69,2],[74,3],[76,1]],[[77,3],[76,1],[74,2]],[[72,2],[69,2],[65,2]],[[67,4],[64,2]],
      [[65,1],[67,1],[70,2],[74,2]],[[69,3],[65,1],[62,2]],[[64,2],[67,1],[69,1],[73,2]],[[76,4],[73,2]],
      [[74,2],[81,3],[79,1]],[[79,2],[76,2],[72,2]],[[74,1],[76,1],[77,3],[74,1]],[[72,3],[69,1],[65,2]],
      [[67,2],[70,2],[74,2]],[[76,1],[74,1],[73,2],[69,2]],[[74,4],[77,2]],[[76,3],[72,2],[67,1]]
    ];
    for (let b=0;b<16;b++){
      const at=b*2, chord=harmony[b];
      play('piano',at,chord[0],2.65,.18,-.23,.56);
      [1,2,3,4,3].forEach((index,k)=>{
        play('piano',at+(k+1)/3+.005*noise(),chord[index],1.53,.087+.014*noise(),-.2,.41);
      });
      let pos=0;
      for (const [note,len] of theme[b]) {
        const t=at+pos/3+.012;
        play('piano',t,note,len/3+.77,.234+.018*noise(),.16,.41);
        if (b>=8) play('strings',t,note,len/3+.31,.066,.38,.28);
        pos+=len;
      }
      for (const [j,idx] of [0,2,3].entries()){
        play('strings',at,chord[idx],2.56,b<3?.042:.076,[-.25,.4,-.54][j],.53);
      }
    }

    // II. Evening, 120 BPM. Syncopated bass and melodic synth-pop in F.
    const pop=[
      [34,58,62,65,69],[36,55,60,64,67],[33,57,60,64,69],[38,57,62,65,69],
      [34,58,62,65,69],[36,55,60,64,67],[41,57,60,65,69],[38,57,62,65,69]
    ];
    const hook=[
      [77,0,77,74,0,72,74,0],[76,0,72,0,0,67,72,76],
      [0,76,77,76,72,0,69,0],[74,0,0,69,0,72,74,76],
      [77,0,77,74,0,72,74,0],[79,0,76,0,72,0,67,0],
      [69,72,77,0,0,76,72,0],[74,0,0,0,69,0,72,76]
    ];
    function drums(t,step,drive){
      const len=drive?1/3:.5;
      if(drive) play('hard',t,step,.333,.34,0,.033);
      else play('kick',t,0,.46,.39);
      play('hat',t+len/2,1,len*.46,drive?.105:.084,.32);
      play('hat',t+len*.75,0,.072,.041,-.38);
    }
    for(let b=0;b<16;b++){
      const at=32+2*b, chord=pop[b%8];
      if (b%8===0) play('crash',at,0,1.9,.16,-.18);
      for(let k=0;k<4;k++){
        const t=at+.5*k;
        if (b<15||k===0) drums(t,k,false);
        if(k%2===1){
          play('snare',t,0,.37,.31);
          play('snare',t+.013,0,.25,.21,-.45);
          play('snare',t+.026,0,.19,.15,.5);
        }
        for(let j=1;j<5;j++){
          play('pad',t+.036,chord[j],.46,.067,j%2?.54:-.54,.12);
          if(k%2===0)play('lead',t+.25,chord[j],.19,.049,j%2?.71:-.61);
        }
      }
      for(const [offset,octave,dur] of [[.06,0,.38],[.63,0,.22],[.88,12,.18],[1.1,0,.32],[1.61,7,.21],[1.86,12,.13]]){
        play('bass',at+offset,chord[0]+octave,dur,.174,0,.056);
      }
      hook[b%8].forEach((key,k)=>{
        if(!key)return;
        const t=at+.25*k;
        play('lead',t,key,.48,.164,.1,.11);
        play('lead',t+.375,key,.39,.057,-.55,.14);
        if(b>=8)play('lead',t,key-12,.39,.088,-.18);
      });
    }

    // III. Night, 180 BPM. A faster variation of the opening motif and a breakdown
    // before the panorama, then the main distorted kick returns at the top.
    const riff=[74,0,81,77,0,76,74,0,70,0,74,77,76,0,72,0];
    for(let b=0;b<22;b++){
      const at=64+b*4/3;
      const root=[26,26,22,24,26,26,29,24][b%8];
      if([0,8,16].includes(b))play('crash',at,0,2,.22,.21);
      for(let k=0;k<4;k++){
        const t=at+k/3;
        if(b!==7&&b!==15&&b!==21)drums(t,root,true);
        if(b===21&&k===0)drums(t,26,true);
        if(k%2===1&&b!==21)play('snare',t,0,.27,.25,-.11);
        if(b!==21){
          play('hat',t,0,.13,.073,-.38);
          play('bass',t+1/6,root+12,.153,.104,0,.04);
        }
        if(b>=4&&b!==21){
          for(let j=0;j<2;j++){
            const key=riff[(b%2)*8+2*k+j];
            if(!key)continue;
            play('rave',t+j/6,key-12,.14,.12,-.43);
            play('rave',t+j/6+.009,key-5,.14,.083,.43);
            if(b>=8)play('rave',t+j/6,key,.21,.091);
            if(b>=16)play('rave',t+j/6+.083,key-24,.079,.13,.25);
          }
        } else if(b!==21&&k%2===0) {
          play('rave',t+1/6,root+36,.13,.17,-.35);
          play('rave',t+1/6,root+43,.13,.13,.35);
        }
      }
      if(b===7||b===15){
        for(let i=0;i<16;i++)play('snare',at+i/12,0,.081,.06+i*.013);
      }
    }
    play('crash',92,0,1.86,.24);
    for(const key of [50,57,62,65,74])play('piano',92,key,2,.106,.1,.54);

    // Noise lifts and accelerating snare rolls link the three tempos.
    for(const end of [32,64,64+32/3,64+64/3]){
      lift(end === 32 ? 3 : 2, end);
      if(end<=64)for(let k=0;k<16;k++)play('snare',end-2+k/8,0,.115,.014+k*.008);
    }
  }

  // Short stereo room. Use less feedback on the dance sections to keep the kick defined.
  for (const delay of [.0397,.0483,.0611,.0713]){
    const lag=Math.round(delay*rate);
    let a=0,b=0;
    for(let i=lag+113;i<N;i++){
      const gain=i<32*rate?.187:.057;
      a+=.29*(left[i-lag]-a);
      b+=.29*(right[i-lag-113]-b);
      right[i]+=gain*a;left[i]+=gain*b;
    }
  }
  for(let i=0;i<N;i++){
    const t=i/rate;
    const gain=(1.23+.01*fade((t-30)/2)-.18*fade((t-62)/2))*fade(t*12)*fade((94-t)/1.2);
    left[i]=.87*tanh(left[i]*gain);right[i]=.87*tanh(right[i]*gain);
  }
  return {left,right,rate};
}

if (typeof module !== 'undefined') module.exports = compose;
