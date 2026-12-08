/* Voice for the display: hold-to-talk (button or Space) over WebRTC to the Pipecat voice bot.
   The peer connection is made once (offer proxied by Barnaby's server at /api/voice/offer); after that the mic track
   is simply enabled while you hold. ?handsfree=1 keeps the mic open (pair with BARNABY_WAKE=1 for "hey Barnaby").
   Barnaby's speech comes back as the remote audio track.

   What he hears comes back too, as he hears it: the connection opens a data channel before its offer (as Pipecat's own
   client does), and the bot's RTVI processor sends every transcription over it. The listening layer (voice/sherpa_stt.py,
   the streaming sherpa-onnx server) turns each partial into an InterimTranscriptionFrame and each endpoint into a
   TranscriptionFrame; Pipecat's RTVI observer (on by default in its PipelineWorker) sends both to the page as
   {label: "rtvi-ai", type: "user-transcription", data: {text, final, timestamp, user_id}} (and the newer "user-input"
   with input_type "transcription"; the same words, so one of each pair is dropped). The text is the current segment
   so far; app.js (Barnaby.hear) shows it in the composer, word by word, in a muted grey.

   Settings (Voice) keeps this browser's choices in localStorage: the microphone and speaker, echo cancellation, noise
   suppression and hands-free. ?handsfree in the address still turns hands-free on for that page.

   ?voicesim=1 (or ?voicesim=<a sentence>) stands in for the voice bot when it isn't there (it runs on its own, and
   listens through the home server): holding speaks the sentence's words to the page as partials, at a talking pace,
   and letting go sends the final, in the very messages Pipecat sends, through the same handler. Nothing is sent
   anywhere; nothing is asked of the system. */
(() => {
  'use strict';
  const B = window.Barnaby;
  const params = new URLSearchParams(location.search);
  const btn = document.getElementById('talk');
  const label = btn.querySelector('.label');
  const audio = new Audio(); audio.autoplay = true;
  let pc = null, micTrack = null, connecting = null, holding = false, channel = null;
  let handsfree = params.has('handsfree');
  const APP = /^app3?$/.test(document.documentElement.dataset.skin || '');   // the app looks say "Listening…" on the button while held
  const hear = B.hear || null;                    // app3: what he hears, live in the composer
  const SIM = params.has('voicesim') && !params.has('film');

  const deviceKey = 'barnaby.voice.devices';
  let deviceSettings = { microphone: '', speaker: '', echoCancellation: true, noiseSuppression: true, handsfree: false },
    previewAudio = null, previewUrl = null;
  try { deviceSettings = { ...deviceSettings, ...JSON.parse(localStorage.getItem(deviceKey) || '{}') }; } catch (_) {}
  if (deviceSettings.handsfree && !params.has('film') && !params.has('mock')) handsfree = true;
  const supportsSpeakerSelection = typeof audio.setSinkId === 'function';
  function saveDevices() { try { localStorage.setItem(deviceKey, JSON.stringify(deviceSettings)); } catch (_) {} }
  const micConstraints = id => ({ echoCancellation: deviceSettings.echoCancellation !== false,
    noiseSuppression: deviceSettings.noiseSuppression !== false, autoGainControl: true,
    ...(id ? { deviceId: { exact: id } } : {}) });
  // echo cancellation and noise suppression: kept for this browser, applied to an open microphone at once
  async function setProcessing(opts) {
    for (const k of ['echoCancellation', 'noiseSuppression']) if (k in opts) deviceSettings[k] = !!opts[k];
    saveDevices();
    if (micTrack && micTrack.applyConstraints) {
      try { await micTrack.applyConstraints(micConstraints(deviceSettings.microphone)); } catch (_) { /* applies on the next connection */ }
    }
  }
  // hands-free: the microphone stays open (with the wake phrase on, he waits for "hey Barnaby")
  async function setHandsfree(on) {
    deviceSettings.handsfree = !!on; saveDevices();
    if (params.has('handsfree')) return;            // the address wins for this page
    handsfree = !!on;
    if (handsfree) { await connect(); if (micTrack) micTrack.enabled = true; if (pc) label.textContent = 'Listening'; }
    else { if (micTrack && !holding) micTrack.enabled = false; if (label.textContent === 'Listening') label.textContent = 'Hold to talk'; }
  }
  // a level meter for Settings: its own short-lived stream on the chosen microphone; returns stop()
  async function micLevel(onLevel) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: micConstraints(deviceSettings.microphone) });
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const an = ctx.createAnalyser(); an.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(an);
    const buf = new Float32Array(an.fftSize);
    let raf = 0, stopped = false;
    const tick = () => {
      if (stopped) return;
      an.getFloatTimeDomainData(buf);
      let sum = 0; for (const x of buf) sum += x * x;
      const rms = Math.sqrt(sum / buf.length);
      onLevel(Math.min(1, Math.max(0, (20 * Math.log10(rms || 1e-6) + 60) / 54)));   // -60 dBFS..-6 dBFS as 0..1
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { stopped = true; cancelAnimationFrame(raf); stream.getTracks().forEach(t => t.stop()); ctx.close().catch(() => {}); };
  }
  // a short, soft two-note chime through the chosen speaker
  async function testSound() {
    const rate = 24000, n = Math.round(rate * 0.9), data = new Int16Array(n);
    for (let i = 0; i < n; i++) {
      const t = i / rate, f = t < 0.32 ? 659.25 : 880, t0 = t < 0.32 ? t : t - 0.32;
      data[i] = Math.round(Math.sin(2 * Math.PI * f * t) * Math.exp(-5 * t0) * Math.min(1, t0 * 200) * 0.32 * 32767);
    }
    const head = new DataView(new ArrayBuffer(44)), w = (o, s) => [...s].forEach((c, k) => head.setUint8(o + k, c.charCodeAt(0)));
    w(0, 'RIFF'); head.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); head.setUint32(16, 16, true); head.setUint16(20, 1, true);
    head.setUint16(22, 1, true); head.setUint32(24, rate, true); head.setUint32(28, rate * 2, true); head.setUint16(32, 2, true);
    head.setUint16(34, 16, true); w(36, 'data'); head.setUint32(40, n * 2, true);
    await playPreview(new Blob([head.buffer, data.buffer], { type: 'audio/wav' }));
  }
  async function enumerateDevices({ requestPermission = false } = {}) {
    if (!navigator.mediaDevices?.enumerateDevices) throw new Error('Audio devices need a secure browser connection.');
    if (requestPermission) {
      const permission = await navigator.mediaDevices.getUserMedia({ audio: true });
      permission.getTracks().forEach(track => track.stop());
    }
    const devices = await navigator.mediaDevices.enumerateDevices();
    return { microphones: devices.filter(d => d.kind === 'audioinput'), speakers: devices.filter(d => d.kind === 'audiooutput'),
      speakerSelectionSupported: supportsSpeakerSelection };
  }
  async function setMicrophone(id) {
    if (connecting) await connecting;
    if (micTrack && pc) {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: micConstraints(id) });
      const next = stream.getAudioTracks()[0];
      next.enabled = micTrack.enabled;
      try {
        const sender = pc.getSenders().find(s => s.track === micTrack);
        if (!sender) throw new Error('The microphone connection has closed. Reconnect voice.');
        await sender.replaceTrack(next);
      } catch (error) { stream.getTracks().forEach(t => t.stop()); throw error; }
      micTrack.stop(); micTrack = next;
    }
    deviceSettings.microphone = id || ''; saveDevices();
  }
  async function applySpeaker(target, id = deviceSettings.speaker) {
    if (supportsSpeakerSelection) await target.setSinkId(id || '');
    else if (id) throw new Error('This browser uses the system speaker. Change it in your system sound settings.');
  }
  async function setSpeaker(id) {
    await applySpeaker(audio, id);
    if (previewAudio) await applySpeaker(previewAudio, id);
    deviceSettings.speaker = id || ''; saveDevices();
  }
  async function playPreview(blob) {
    if (previewAudio) { previewAudio.pause(); previewAudio.src = ''; }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(blob);
    previewAudio = new Audio(previewUrl);
    await applySpeaker(previewAudio);
    await previewAudio.play();
  }

  // the bot's messages: what he hears (everything else the bot reports is for other clients)
  let lastKey = '';
  function onMessage(raw) {
    let m = raw;
    if (typeof raw === 'string') { try { m = JSON.parse(raw); } catch (_) { return; } }
    if (!m || m.label !== 'rtvi-ai' || !m.data) return;
    const d = m.data;
    if (!(m.type === 'user-transcription' || (m.type === 'user-input' && d.input_type === 'transcription'))) return;
    const key = `${d.final ? 1 : 0}|${d.timestamp || ''}|${d.text}`;
    if (key === lastKey) return;                  // the same transcription, told twice
    lastKey = key;
    if (hear) hear.text(String(d.text || ''), !!d.final);
  }

  function releaseConnection(peer = pc) {
    if (peer !== pc) return;
    pc = null; channel = null;
    if (micTrack) micTrack.stop();
    micTrack = null; audio.srcObject = null;
    if (peer && peer.connectionState !== 'closed') peer.close();
    label.textContent = 'Hold to talk';
  }

  async function connect() {
    if (SIM) return;
    if (pc && pc.connectionState === 'connected') return;
    if (connecting) return connecting;
    connecting = (async () => {
      label.textContent = 'Connecting…';
      const stream = await navigator.mediaDevices.getUserMedia({ audio: micConstraints(deviceSettings.microphone) });
      micTrack = stream.getAudioTracks()[0];
      await applySpeaker(audio);
      micTrack.enabled = handsfree;
      pc = new RTCPeerConnection();
      pc.addTransceiver(micTrack, { direction: 'sendrecv', streams: [stream] });
      channel = pc.createDataChannel('chat', { ordered: true });   // before the offer, so the offer carries it
      channel.onmessage = e => onMessage(e.data);
      pc.ontrack = e => { audio.srcObject = e.streams[0] || new MediaStream([e.track]); };
      const peer = pc;
      pc.onconnectionstatechange = () => {
        if (pc === peer && ['failed', 'closed', 'disconnected'].includes(peer.connectionState)) releaseConnection(peer);
      };
      await pc.setLocalDescription(await pc.createOffer());
      await new Promise(res => {                       // gather ICE (all local) before sending the offer
        if (pc.iceGatheringState === 'complete') return res();
        const t = setTimeout(res, 1500);
        pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } };
      });
      const r = await fetch('/api/voice/offer', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sdp: pc.localDescription.sdp, type: pc.localDescription.type }) });
      if (!r.ok) throw new Error('voice bot not reachable (' + r.status + ')');
      await pc.setRemoteDescription(await r.json());
      label.textContent = handsfree ? 'Listening' : 'Hold to talk';
    })();
    try { await connecting; } catch (e) { if (B.voiceProblem) B.voiceProblem('failed', String(e.message || e)); else B.addMsg('error note', 'Voice', String(e.message || e)); releaseConnection(); if (hear) hear.stop(); }
    finally { connecting = null; }
  }

  // hold-to-talk, told to the bot (voice/talk.py): while you hold, a pause doesn't send what you've said; letting go does
  function tell(state) {
    if (handsfree || !channel) return;
    const ch = channel, send = () => { try { ch.send(JSON.stringify({ type: 'barnaby-talk', state })); } catch (_) { /* the connection is going */ } };
    if (ch.readyState === 'open') send();
    else if (ch.readyState === 'connecting') ch.addEventListener('open', send, { once: true });   // the first press opens it
  }
  async function down() {
    if (holding) return;
    holding = true;
    btn.classList.add('on');
    if (hear) hear.start(); else B.setStatus('listening');
    await connect();
    if (SIM && holding) { if (APP && !handsfree) label.textContent = 'Listening…'; sim.start(); return; }
    if (micTrack && holding) { tell('down'); micTrack.enabled = true; if (APP && !handsfree) label.textContent = 'Listening…'; }
  }
  function up() {
    if (!holding) return;
    holding = false;
    btn.classList.remove('on');
    if (APP && label.textContent === 'Listening…') label.textContent = 'Hold to talk';
    if (micTrack && !handsfree) setTimeout(() => { if (!holding) { micTrack.enabled = false; tell('up'); } }, 350); // keep the tail of the word
    if (hear) hear.stop(); else B.setStatus(null);
    if (SIM) sim.stop();
  }

  // ?voicesim: the bot's side of a held sentence, message for message as Pipecat 1.17 sends it (both forms)
  const sim = (() => {
    const v = params.get('voicesim');
    const words = (v && v !== '1' ? v : 'What’s due tomorrow, and are we short on anything?').split(/\s+/).filter(Boolean);
    let timer = null, n = 0, t0 = 0;
    const send = (text, final) => {
      const data = { text, user_id: 'martin', timestamp: new Date().toISOString(), final };
      onMessage(JSON.stringify({ label: 'rtvi-ai', type: 'user-input', data: { ...data, input_type: 'transcription' } }));
      onMessage(JSON.stringify({ label: 'rtvi-ai', type: 'user-transcription', data }));
    };
    return {
      start() {
        clearTimeout(timer); n = 0; t0 = Date.now();
        const next = () => {                             // the first words after a breath, then a talking pace
          if (!holding || n >= words.length) return;
          n++; send(words.slice(0, n).join(' '), false);
          timer = setTimeout(next, 170 + 40 * Math.min(4, words[n - 1].length / 2) + (/[,.?!]$/.test(words[n - 1]) ? 160 : 0));
        };
        timer = setTimeout(next, 700);
      },
      stop() {
        clearTimeout(timer);
        if (n) setTimeout(() => send(words.slice(0, n).join(' '), true), 450);   // the endpoint, once the tail is in
      },
    };
  })();

  btn.addEventListener('pointerdown', e => { e.preventDefault(); down(); });
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointerleave', up);
  // Space talks anywhere but a field you're typing in. The ask field counts as free while it's empty: a space can't
  // start a question, so holding it there talks too.
  const askInput = document.getElementById('ask-input');
  const spaceTalks = t => !(t && (/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName) || t.isContentEditable)) ||
    (t === askInput && !t.value.trim());
  document.addEventListener('keydown', e => {
    if (e.code !== 'Space') return;
    if (holding) { e.preventDefault(); return; }               // held: no spaces typed meanwhile
    if (!e.repeat && spaceTalks(e.target)) { e.preventDefault(); down(); }
  });
  document.addEventListener('keyup', e => { if (e.code === 'Space' && holding) { e.preventDefault(); up(); } });
  if (handsfree) connect();
  window.BarnabyVoice = { connect, onMessage, enumerateDevices, setMicrophone, setSpeaker, playPreview, setProcessing,
    setHandsfree, micLevel, testSound, getDeviceSettings: () => ({ ...deviceSettings }), supportsSpeakerSelection,
    get handsfree() { return handsfree; }, get handsfreeFromAddress() { return params.has('handsfree'); },
    get channel() { return channel; } };
})();
