/* fx.js - sounds and vibration. All sounds are made on the fly with the Web Audio API, so there are no audio files.
   FX.cfg() is set by app.js and returns the player's settings: { sound, vol (0-100), haptic }. */
'use strict';
const FX = (() => {
  let ctx = null, master = null;
  const cfg = () => (FX.cfg && FX.cfg()) || { sound: true, vol: 70, haptic: true };

  function audio() {
    if (!ctx) {
      try { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); master = ctx.createGain(); master.connect(ctx.destination); }
      catch (e) { return null; }
    }
    if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* ignore */ } }
    master.gain.value = Math.max(0, Math.min(1, cfg().vol / 100)) * .6;
    return ctx;
  }
  /* a soft tone with a quick attack and a decay; slide moves the pitch */
  function tone(f, at, dur, type, vol, slide) {
    const c = ctx, o = c.createOscillator(), g = c.createGain(), t0 = c.currentTime + at;
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || .3, t0 + .012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + .05);
  }
  /* filtered noise for splashes */
  function noise(at, dur, vol, from, to) {
    const c = ctx, n = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t0 = c.currentTime + at;
    s.buffer = buf; f.type = 'lowpass'; f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t0);
  }
  const NOTE = { c5: 523.25, e5: 659.25, g5: 783.99, a5: 880, c6: 1046.5, e6: 1318.5, g6: 1568 };
  const SOUND = {
    cast: () => { noise(0, .35, .5, 3200, 300); tone(220, 0, .18, 'sine', .12, 90); },
    bite: () => { tone(NOTE.a5, 0, .16, 'triangle', .3); tone(NOTE.e6, .09, .22, 'triangle', .3); },
    hit: () => { tone(660, 0, .09, 'square', .12, 990); },
    miss: () => { tone(190, 0, .2, 'sawtooth', .13, 90); },
    escape: () => { tone(330, 0, .16, 'triangle', .22, 200); tone(220, .14, .26, 'triangle', .22, 130); },
    catch: () => { [NOTE.c5, NOTE.e5, NOTE.g5, NOTE.c6].forEach((f, i) => tone(f, i * .09, .26, 'triangle', .26)); },
    rare: () => { [NOTE.c5, NOTE.e5, NOTE.g5, NOTE.c6, NOTE.e6, NOTE.g6].forEach((f, i) => { tone(f, i * .08, .5, 'triangle', .26); tone(f * 2, i * .08 + .02, .35, 'sine', .08); }); noise(.45, .5, .12, 9000, 2500); },
    coin: () => { tone(1318, 0, .1, 'square', .1); tone(1760, .07, .22, 'square', .1); },
    note: () => { tone(NOTE.g5, 0, .12, 'sine', .22); tone(NOTE.c6, .1, .2, 'sine', .22); },
    ach: () => { [NOTE.e5, NOTE.g5, NOTE.c6, NOTE.e6].forEach((f, i) => tone(f, i * .1, .3, 'triangle', .22)); },
    splash: () => { noise(0, .3, .35, 2800, 500); tone(480, 0, .09, 'sine', .08, 180); },
    click: () => { tone(900, 0, .04, 'square', .05); },
    error: () => { tone(200, 0, .14, 'square', .1); tone(150, .12, .18, 'square', .1); }
  };
  return {
    cfg: null,
    play(name) {
      try { if (!cfg().sound || !SOUND[name]) return; if (!audio()) return; SOUND[name](); } catch (e) { /* sound is optional */ }
    },
    buzz(ms) {
      try { if (cfg().haptic && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* no haptics */ }
    },
    /* browsers only allow sound after a tap, so unlock it on the first one */
    unlock() { try { audio(); } catch (e) { /* ignore */ } }
  };
})();
document.addEventListener('pointerdown', () => FX.unlock(), { once: true });
