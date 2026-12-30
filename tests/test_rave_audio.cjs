
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(process.argv[2] || 'src/action.js', 'utf8');
const begin = source.indexOf('function raveBeat(level) {');
const end = source.indexOf('\n}', begin) + 2;
assert(begin >= 0 && end > begin, 'raveBeat must exist in the actual game source');

function exercise({voiceOff, activated = true, level = .5, audioReady = true} = {}) {
  const edges = [], nodes = [], effects = {name: 'effects'}, starts = [], stops = [];
  let audioRequests = 0;
  const param = () => ({setValueAtTime() {}, exponentialRampToValueAtTime() {}});
  const node = name => {
    const n = {name, gain: param(), frequency: param(),
      connect(to) { edges.push([n.name, to.name]); return to; },
      start(at) { starts.push(at); }, stop(at) { stops.push(at); }
    };
    nodes.push(n);
    return n;
  };
  const ctx = {voiceOff, navigator: {userActivation: {hasBeenActive: activated}}, clock: 10,
    startAudio() { audioRequests++; return audioReady; },
    audioGroups: {effects},
    audioCtx: {currentTime: 123,
      createOscillator: () => node('oscillator'),
      createGain: () => node('gain')}
  };
  const actual = vm.runInNewContext('(' + source.slice(begin, end) + ')', ctx);
  actual(level);
  return {edges, nodes: nodes.length, starts, stops, audioRequests};
}
const voicesOn = exercise({voiceOff: false});
assert(voicesOn.starts.length > 0, 'Metsareiv should play with the effects bus');
assert(voicesOn.edges.every(([from, to]) => (from === 'oscillator' && to === 'gain') ||
  (from === 'gain' && to === 'effects')), 'Metsareiv must remain exclusively on the effects bus');
assert.deepEqual(exercise({voiceOff: true}), voicesOn,
  'Muting character speech must not mute or retime Metsareiv effects');
for (const options of [{activated: false},{level: 0},{audioReady: false}]) {
  const result = exercise({voiceOff: true,...options});
  assert.equal(result.nodes, 0, 'Inactive or blocked music must not create audio nodes');
}
console.log('PASS: speech mute leaves Metsareiv timing and effects routing unchanged');
