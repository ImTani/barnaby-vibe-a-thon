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
  const handsfree = params.has('handsfree');
  const APP = /^app3?$/.test(document.documentElement.dataset.skin || '');   // the app looks say "Listening…" on the button while held
  const hear = B.hear || null;                    // app3: what he hears, live in the composer
  const SIM = params.has('voicesim') && !params.has('film');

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

  async function connect() {
    if (SIM) return;
    if (pc && pc.connectionState === 'connected') return;
    if (connecting) return connecting;
    connecting = (async () => {
      label.textContent = 'Connecting…';
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      micTrack = stream.getAudioTracks()[0];
      micTrack.enabled = handsfree;
      pc = new RTCPeerConnection();
      pc.addTransceiver(micTrack, { direction: 'sendrecv', streams: [stream] });
      channel = pc.createDataChannel('chat', { ordered: true });   // before the offer, so the offer carries it
      channel.onmessage = e => onMessage(e.data);
      pc.ontrack = e => { audio.srcObject = e.streams[0] || new MediaStream([e.track]); };
      pc.onconnectionstatechange = () => {
        if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) { pc = null; channel = null; label.textContent = 'Hold to talk'; }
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
    try { await connecting; } catch (e) { B.addMsg('error note', 'Voice', String(e.message || e)); pc = null; channel = null; label.textContent = 'Hold to talk'; if (hear) hear.stop(); }
    finally { connecting = null; }
  }

  async function down() {
    if (holding) return;
    holding = true;
    btn.classList.add('on');
    if (hear) hear.start(); else B.setStatus('listening');
    await connect();
    if (SIM && holding) { if (APP && !handsfree) label.textContent = 'Listening…'; sim.start(); return; }
    if (micTrack && holding) { micTrack.enabled = true; if (APP && !handsfree) label.textContent = 'Listening…'; }
  }
  function up() {
    if (!holding) return;
    holding = false;
    btn.classList.remove('on');
    if (APP && label.textContent === 'Listening…') label.textContent = 'Hold to talk';
    if (micTrack && !handsfree) setTimeout(() => { if (!holding) micTrack.enabled = false; }, 350); // keep the tail of the word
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
  document.addEventListener('keydown', e => {
    if (e.code === 'Space' && !e.repeat && !(e.target && e.target.tagName === 'INPUT')) { e.preventDefault(); down(); }
  });
  document.addEventListener('keyup', e => { if (e.code === 'Space' && !(e.target && e.target.tagName === 'INPUT')) up(); });
  if (handsfree) connect();
  window.BarnabyVoice = { connect, onMessage, get channel() { return channel; } };
})();
