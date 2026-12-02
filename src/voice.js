// Voice: speaking steps aloud, listening for commands, keeping the screen awake,
// and taking the earbud play/pause button as "next".

const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);

export const voice = {
  canSpeak: typeof window !== "undefined" && "speechSynthesis" in window,
  canListen: !!SR,
  speaking: false,
  listening: false,
  onCommand: null, // (cmd) => void. cmd: next | back | repeat | status | finish
  _rec: null,
  _want: false,
  _lastHit: 0,
  _wake: null,
  _audio: null,
  rate: 1, // speaking speed, from the profile
  voiceName: "", // a voice picked in the profile; empty = phone default
  voices() { try { return speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang)); } catch (e) { return []; } },

  say(text) {
    if (!this.canSpeak) return;
    const t = String(text).replace(/–/g, " to ").replace(/per km/g, "per kilometre").replace(/(\d) km/g, "$1 kilometres").replace(/ x /g, " times ").replace(/(\d) s\b/g, "$1 seconds").replace(/(\d) min\b/g, "$1 minutes");
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(t);
      u.lang = "en-GB";
      u.rate = this.rate || 1;
      const v = this.voiceName && this.voices().find((x) => x.name === this.voiceName);
      if (v) { u.voice = v; u.lang = v.lang; }
      u.onstart = () => { this.speaking = true; };
      u.onend = u.onerror = () => { setTimeout(() => { this.speaking = false; }, 400); };
      speechSynthesis.speak(u);
    } catch (e) {}
  },
  hush() { try { speechSynthesis.cancel(); } catch (e) {} this.speaking = false; },

  // Words to commands. The app never says these words itself, so it won't trigger on its own voice.
  parse(text) {
    const s = text.toLowerCase();
    if (/\b(finish workout|end workout|stop workout)\b/.test(s)) return "finish";
    if (/\b(next|done|go)\b/.test(s)) return "next";
    if (/\b(back|undo)\b/.test(s)) return "back";
    if (/\b(repeat|again|what)\b/.test(s)) return "repeat";
    if (/\b(time|status|how long)\b/.test(s)) return "status";
    return null;
  },
  _hit(cmd) {
    if (!cmd || !this.onCommand) return;
    if (Date.now() - this._lastHit < 2000) return;
    this._lastHit = Date.now();
    this.onCommand(cmd);
  },

  startListening() {
    if (!SR || this._want) return;
    this._want = true;
    const go = () => {
      if (!this._want) return;
      const r = new SR();
      r.lang = "en-GB";
      r.continuous = true;
      r.interimResults = true;
      r.onresult = (e) => {
        if (this.speaking) return;
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const cmd = this.parse(e.results[i][0].transcript);
          if (cmd) { this._hit(cmd); try { r.abort(); } catch (x) {} return; }
        }
      };
      r.onstart = () => { this.listening = true; };
      r.onend = () => { this.listening = false; if (this._want) setTimeout(go, 250); };
      r.onerror = (e) => { if (e.error === "not-allowed" || e.error === "service-not-allowed") { this._want = false; } };
      this._rec = r;
      try { r.start(); } catch (e) { setTimeout(go, 1000); }
    };
    go();
  },
  stopListening() {
    this._want = false;
    try { this._rec && this._rec.abort(); } catch (e) {}
    this.listening = false;
  },

  // Dictation: speech to text for notes. Calls onText(finalText) for each finished phrase.
  dictate(onText, onEnd) {
    if (!SR) return null;
    const r = new SR();
    r.lang = navigator.language || "en-GB";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onText(e.results[i][0].transcript.trim()); };
    r.onend = () => onEnd && onEnd();
    r.onerror = (e) => { if (onEnd) onEnd(e.error); };
    try { r.start(); } catch (e) { return null; }
    return () => { try { r.stop(); } catch (e) {} };
  },

  async keepAwake(on) {
    try {
      if (on && "wakeLock" in navigator) {
        this._wake = await navigator.wakeLock.request("screen");
      } else if (!on && this._wake) { await this._wake.release(); this._wake = null; }
    } catch (e) {}
  },

  // A silent audio loop makes the phone treat the page as "playing", so the
  // earbud button sends play/pause/next to us.
  earbuds(on) {
    if (!("mediaSession" in navigator)) return;
    if (on) {
      if (!this._audio) {
        this._audio = new Audio(silentWav());
        this._audio.loop = true;
      }
      this._audio.play().catch(() => {});
      const next = () => { this._hit("next"); this._audio.play().catch(() => {}); };
      for (const a of ["play", "pause", "nexttrack"]) { try { navigator.mediaSession.setActionHandler(a, next); } catch (e) {} }
      try { navigator.mediaSession.setActionHandler("previoustrack", () => this._hit("back")); } catch (e) {}
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: "Running Coach", artist: "Workout" }); } catch (e) {}
    } else {
      if (this._audio) this._audio.pause();
      for (const a of ["play", "pause", "nexttrack", "previoustrack"]) { try { navigator.mediaSession.setActionHandler(a, null); } catch (e) {} }
    }
  },
  setTitle(t) { try { navigator.mediaSession.metadata = new MediaMetadata({ title: t, artist: "Running Coach" }); } catch (e) {} },
};

// One second of near-silence as a WAV data URL. Fully silent audio can be ignored by some phones.
function silentWav() {
  const n = 8000, b = new ArrayBuffer(44 + n), v = new DataView(b);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  w(36, "data"); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128 + (i % 2));
  let s = ""; const u = new Uint8Array(b);
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return "data:audio/wav;base64," + btoa(s);
}
