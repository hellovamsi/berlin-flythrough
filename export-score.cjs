// Run with Node alone. Keep the notes readable while preserving the original mix order.
const fs = require('node:fs');
const path = require('node:path');
const compose = require('./score.js');
const scoreFile = path.join(__dirname, 'score.json');
const rate = 44100;
const names = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
const instruments = {
  piano: 'Felt piano', strings: 'Bowed strings', pad: 'Stereo synth pad',
  lead: 'Plucked synth lead', bass: 'Synth bass', rave: 'Detuned saw lead',
  kick: 'Pop kick', hard: 'Pitched distorted kick', snare: 'Snare',
  hat: 'Hi-hat', crash: 'Crash cymbal', lift: 'Rising filtered noise'
};
const pitched = new Set(['piano','strings','pad','lead','bass','rave','hard']);

function transcribe() {
  const events = [];
  const audio = compose(rate, {record({type,time,key,length,volume,pan,release,seed}) {
    const event = {start:time, instrument:type};
    if (pitched.has(type)) event.note = names[key%12] + (Math.floor(key/12)-1);
    if (type === 'hat') event.articulation = key ? 'open' : 'closed';
    events.push({...event, duration:length, volume, pan, release, order:events.length, seed});
  }});
  events.sort((a,b) => a.start-b.start || a.order-b.order);
  const header = {
    title: 'Spree Variations',
    duration: audio.left.length/rate,
    sampleRate: rate,
    timeUnit: 'seconds',
    tuning: 'A4 = 440 Hz',
    sections: [
      {name:'Morning', style:'Classical', start:0, end:32, bpm:90, meter:'3/4'},
      {name:'Evening', style:'Synth-pop', start:32, end:64, bpm:120, meter:'4/4'},
      {name:'Night', style:'Hardcore techno', start:64, end:94, bpm:180, meter:'4/4'}
    ],
    instruments
  };
  // One event per line makes changes easy to review in Git.
  const text = JSON.stringify(header,null,2).slice(0,-2) + ',\n  "events": [\n' +
    events.map(e => '    ' + JSON.stringify(e)).join(',\n') + '\n  ]\n}\n';
  return {text, audio};
}

function synthesize(text) {
  const score = JSON.parse(text);
  if (score.sampleRate !== rate || score.duration !== 94) throw Error('Expected a 94-second score at 44100 Hz.');
  const events = score.events.map(e => {
    const {instrument:type,start:time,duration:length,volume,pan,release,order,seed} = e;
    if (!Object.hasOwn(instruments,type) || !Number.isFinite(time) || time < 0 || time >= score.duration ||
        !Number.isFinite(length) || length <= 0 || !Number.isInteger(order) ||
        (type !== 'lift' && !(Number.isFinite(volume) && volume >= 0 && Math.abs(pan) <= 1 && release > 0))) {
      throw Error('Invalid event: ' + JSON.stringify(e));
    }
    let key = 0;
    if (pitched.has(type)) {
      const match = /^([A-G]#?)([0-8])$/.exec(e.note);
      if (!match || !names.includes(match[1])) throw Error('Invalid note: ' + e.note);
      key = names.indexOf(match[1]) + 12*(Number(match[2])+1);
    } else if (type === 'hat') {
      key = Number(e.articulation === 'open');
    }
    return {type,time,key,length,volume,pan,release,order,seed};
  });
  events.sort((a,b) => a.order-b.order);
  return compose(rate,{events});
}

function verify(text, original) {
  const replay = synthesize(text);
  for (const channel of ['left','right']) {
    if (!Buffer.from(original[channel].buffer).equals(Buffer.from(replay[channel].buffer))) {
      throw Error('Replayed audio differs on the ' + channel + ' channel.');
    }
  }
}

function wav({left,right}) {
  const data = Buffer.alloc(44 + left.length*4);
  data.write('RIFF',0);
  data.writeUInt32LE(data.length-8,4);
  data.write('WAVEfmt ',8);
  data.writeUInt32LE(16,16);
  data.writeUInt16LE(1,20); // Linear PCM
  data.writeUInt16LE(2,22);
  data.writeUInt32LE(rate,24);
  data.writeUInt32LE(rate*4,28);
  data.writeUInt16LE(4,32);
  data.writeUInt16LE(16,34);
  data.write('data',36);
  data.writeUInt32LE(data.length-44,40);
  for (let i=0;i<left.length;i++) {
    data.writeInt16LE(Math.round(left[i]*32767),44+4*i);
    data.writeInt16LE(Math.round(right[i]*32767),46+4*i);
  }
  return data;
}

const [mode = 'json', input = scoreFile] = process.argv.slice(2);
if (mode === 'wav') {
  const output = path.join(__dirname,'renders','score.wav');
  const data = wav(synthesize(fs.readFileSync(input,'utf8')));
  fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(output,data);
  console.log('Saved renders/score.wav');
} else if (mode === 'json' || mode === 'check') {
  const {text,audio} = transcribe();
  if (mode === 'check' && fs.readFileSync(scoreFile,'utf8') !== text) {
    throw Error('score.json differs from score.js. Run npm run score to regenerate it.');
  }
  verify(text,audio);
  if (mode === 'json') fs.writeFileSync(scoreFile,text);
  console.log('Verified score.json against every sample of both stereo channels.');
} else {
  throw Error('Usage: node export-score.cjs [json|check|wav [score.json]]');
}
