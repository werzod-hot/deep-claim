'use strict';
// Recorded 8-bit sounds (CC0, licences in audio/LICENSES.txt), picked by the user on 6.12.2026 from the listening page.
// They replace the generated sounds when loaded; if a file fails to load, the generated sound plays as before.
const SAMPLE_FILES = {
  dig: 'dig.wav', ore1: 'ore1.wav', ore2: 'ore2.wav', ore3: 'ore3.wav', ore4: 'ore4.wav', sell: 'sell.wav', alarm: 'alarm.wav',
  upgrade: 'upgrade.ogg', hit: 'hit.wav', boom: 'boom.wav', rumble: 'rumble.wav', record: 'record.ogg', tap: 'tap.wav', error: 'error.wav',
  music: 'music.wav',
};
const SMP = {};
let smpMusic = null;
function samplesLoad() {
  if (!AC || samplesLoad.started) return; samplesLoad.started = true;
  for (const k of Object.keys(SAMPLE_FILES)) {
    fetch('audio/' + SAMPLE_FILES[k]).then(r => r.arrayBuffer())
      .then(b => new Promise((ok, no) => AC.decodeAudioData(b, ok, no)))
      .then(buf => { SMP[k] = buf; if (k === 'music') smpStartMusic(); })
      .catch(() => { /* missing file: the generated sound stays */ });
  }
}
function playSample(name, rate, vol) {
  if (!AC || !SMP[name]) return false;
  const s = AC.createBufferSource(), g = AC.createGain();
  s.buffer = SMP[name]; s.playbackRate.value = rate || 1; g.gain.value = (vol == null ? 0.6 : vol) * CFG.VOLUME;
  s.connect(g); g.connect(master); s.start();
  return true;
}
function smpStartMusic() {
  if (!AC || !SMP.music || smpMusic) return;
  const s = AC.createBufferSource(), g = AC.createGain();
  s.buffer = SMP.music; s.loop = true; g.gain.value = 0.28;
  s.connect(g); g.connect(musicBus); s.start(); smpMusic = s;
}
