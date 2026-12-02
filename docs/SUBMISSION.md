# Submission checklist

- [x] Product ad complete; cinematic showreel parked.
- [x] Published ad linked from README: https://youtu.be/nhG8BF6nd-A.
- [x] README, writeup, MCP setup and walkthrough guide present, and brought up to date with the code on 3 Dec.
- [x] Provider setup in the app, with OpenRouter selected initially and Claude Code optional.
- [x] Provider-based Build writer, system management and complete voice controls implemented.
- [x] One-command setup (`scripts/setup.sh`, `scripts/setup.ps1`), with Python 3.14.10 fetched into the repo and
      Node 26 LTS recommended (24 the floor).
- [x] Compose on Barnaby's own model provider (Synapse's local Custom mode), with no Synapse key; tested up to the
      request reaching a stub provider with the right model.
- [x] The local API's Host and Origin guard, the voice bot's per-launch token, and keys kept from the browser, the
      event log and unrelated child processes.
- [x] 198 Python tests, `tests/ui/check_app.js` and `tests/ui/check_settings.js` pass (3 Dec).
- [x] `scripts/demo_check.py` on today's stack (3 Dec): 14/16, every check but Compose's two (Ollama, the saved
  model, wasn't running). Recorded in the README.
- [ ] Add your provider key in Settings and run a live Ask / Unlock / Compose / Build rehearsal.
- [ ] Record the walkthrough using docs/WALKTHROUGH.md, including a brief Settings and voice-device setup shot.
- [ ] Edit and upload the walkthrough, then add its link to README and the submission form.
- [ ] Review the final local code changes and push the completed checkpoint.
- [ ] Check the submission form’s repository/video links and required participant details, then submit.

The recorded 16/16 demo benchmark used the Claude Code login, and composed on Synapse's hosted service before its
model was retired on 30 Nov. Offline tests use scripted models and a stub provider, and do not prove a fresh provider
request succeeds. Do not label them as a new live demo run.
