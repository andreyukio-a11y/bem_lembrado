/**
 * Bem Lembrado - Módulo de Sons, Notificações, Voz Ativa e Fechamento de Ciclo
 */

class SoundNotificationManager {
  constructor() {
    this.audioCtx = null;
    this.alarmInterval = null;
    this.isAlarmRunning = false;
    this.voiceFeedbackEnabled = true;
    this.speechRate = parseFloat(localStorage.getItem("bemlembrado_voice_rate")) || 0.95;
    this.swRegistration = null;
    this.currentAudio = null;
    this.ttsCache = new Map();
    this.ttsRequestId = 0;
    this.initServiceWorker();
  }

  async initServiceWorker() {
    if ("serviceWorker" in navigator) {
      try {
        const reg = await navigator.serviceWorker.register("sw.js");
        this.swRegistration = reg;
        console.log("[LembreVoz SW] Registrado:", reg.scope);
        return reg;
      } catch (err) {
        console.warn("[LembreVoz SW] Erro ao registrar:", err);
      }
    }
    return null;
  }

  _initAudioContext() {
    if (!this.audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioContext();
    }
  }

  _speakNative(text, rate) {
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "pt-BR";
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const ptVoices = voices.filter(v => (v.lang || "").toLowerCase().startsWith("pt-br") || (v.lang || "").toLowerCase().startsWith("pt_"));
      const preferred = ptVoices.find(v => /natural|google|luciana|francisca|thalita|maria|antonio/i.test(v.name || "")) || ptVoices[0];
      if (preferred) utterance.voice = preferred;
      utterance.rate = rate || 0.95;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn("Erro ao sintetizar voz nativa:", e);
    }
  }

  // Síntese de Voz Humana (Fish Audio / Neural TTS via /api/tts com fallback nativo)
  async speak(text, customRate = null) {
    if (!this.voiceFeedbackEnabled || !text || !text.trim()) return;
    const rate = Math.min(1.5, Math.max(0.75, customRate || this.speechRate || 0.95));
    const reqId = ++this.ttsRequestId;
    this.stopSpeech(false);

    const playAudioUrl = async (url) => {
      if (reqId !== this.ttsRequestId) return;
      const audio = new Audio(url);
      audio.playbackRate = rate;
      this.currentAudio = audio;
      audio.onended = () => {
        if (this.currentAudio === audio) this.currentAudio = null;
      };
      audio.onerror = () => {
        if (this.currentAudio === audio) this.currentAudio = null;
        if (reqId === this.ttsRequestId) this._speakNative(text, rate);
      };
      await audio.play();
    };

    try {
      const cacheKey = text.trim();
      if (this.ttsCache.has(cacheKey)) {
        await playAudioUrl(this.ttsCache.get(cacheKey));
        return;
      }

      const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 14000) : null;
      const resp = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cacheKey }),
        signal: controller ? controller.signal : undefined
      });
      if (timer) clearTimeout(timer);

      if (reqId !== this.ttsRequestId) return;

      if (resp.ok) {
        const blob = await resp.blob();
        if (blob && blob.size > 200) {
          const objUrl = URL.createObjectURL(blob);
          if (this.ttsCache.size >= 25) {
            const firstKey = this.ttsCache.keys().next().value;
            const oldUrl = this.ttsCache.get(firstKey);
            this.ttsCache.delete(firstKey);
            try { URL.revokeObjectURL(oldUrl); } catch (_) {}
          }
          this.ttsCache.set(cacheKey, objUrl);
          await playAudioUrl(objUrl);
          return;
        }
      }
    } catch (e) {
      console.warn("TTS servidor indisponível, usando voz nativa:", e);
    }

    if (reqId === this.ttsRequestId) {
      this._speakNative(text, rate);
    }
  }

  stopSpeech(bumpReq = true) {
    if (bumpReq) this.ttsRequestId++;
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch (_) {}
      this.currentAudio = null;
    }
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }

  // Toca um único acorde suave (plim sutil)
  playPleasantChime() {
    try {
      this._initAudioContext();
      const ctx = this.audioCtx;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.type = "sine";
      osc2.type = "sine";
      osc1.frequency.setValueAtTime(523.25, now);
      osc2.frequency.setValueAtTime(783.99, now + 0.12);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.exponentialRampToValueAtTime(0.25, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.6);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.9);

      if ("vibrate" in navigator) {
        navigator.vibrate([120, 80, 120]);
      }
    } catch (e) {
      console.warn("Não foi possível tocar o sino:", e);
    }
  }

  // Alarme contínuo: repete o sino suave e fala o lembrete
  startContinuousAlarm(medName = "remédio", intervalMs = 2800) {
    if (typeof medName === "number") {
      intervalMs = medName;
      medName = "remédio";
    }
    if (this.isAlarmRunning) return;
    this.isAlarmRunning = true;
    
    this.playPleasantChime();
    
    // Fala gentilmente após o primeiro toque
    setTimeout(() => {
      if (this.isAlarmRunning) {
        this.speak(`Hora do seu remédio: ${medName}. Você já tomou?`);
      }
    }, 600);

    this.alarmInterval = setInterval(() => {
      this.playPleasantChime();
    }, intervalMs);
  }

  stopContinuousAlarm() {
    this.isAlarmRunning = false;
    this.stopSpeech();
    if (this.alarmInterval) {
      clearInterval(this.alarmInterval);
      this.alarmInterval = null;
    }
  }

  // Som de confirmação alegre e congratulação por voz
  playSuccessChime() {
    try {
      this._initAudioContext();
      const ctx = this.audioCtx;
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const now = ctx.currentTime;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const osc3 = ctx.createOscillator();
      const gain = ctx.createGain();

      osc1.frequency.setValueAtTime(523.25, now);
      osc2.frequency.setValueAtTime(659.25, now + 0.1);
      osc3.frequency.setValueAtTime(783.99, now + 0.2);

      gain.gain.setValueAtTime(0.01, now);
      gain.gain.exponentialRampToValueAtTime(0.3, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);

      osc1.connect(gain);
      osc2.connect(gain);
      osc3.connect(gain);
      gain.connect(ctx.destination);

      osc1.start(now);
      osc1.stop(now + 0.7);
      osc2.start(now + 0.1);
      osc2.stop(now + 0.9);
      osc3.start(now + 0.2);
      osc3.stop(now + 1.2);

      if ("vibrate" in navigator) {
        navigator.vibrate([200]);
      }
    } catch (e) {
      console.warn("Erro no som de sucesso:", e);
    }
  }

  async requestNotificationPermission() {
    if (!("Notification" in window)) return "unsupported";
    try {
      const perm = await Notification.requestPermission();
      if (perm === "granted") {
        await this.initServiceWorker();
      }
      return perm;
    } catch (e) {
      return Notification.permission;
    }
  }

  async notify(title, body, tag = "bemlembrado-alerta", itemId = null) {
    if (!("Notification" in window)) return;

    if (Notification.permission === "default") {
      try {
        await this.requestNotificationPermission();
      } catch (e) {}
    }

    if (Notification.permission === "granted") {
      const options = {
        body: body,
        icon: "icon-192.png",
        badge: "favicon.png",
        vibrate: [300, 150, 300, 150, 300],
        tag: tag,
        renotify: true,
        requireInteraction: true,
        data: { itemId: itemId }
      };

      if (itemId) {
        options.actions = [
          { action: "confirm_taken", title: "Já Tomei" },
          { action: "snooze", title: "Ver no App" }
        ];
      }

      // 1. Tenta exibir via Service Worker (obrigatório para Android Chrome e mobile)
      try {
        if ("serviceWorker" in navigator) {
          let reg = this.swRegistration || await navigator.serviceWorker.getRegistration();
          if (!reg) {
            reg = await navigator.serviceWorker.ready;
          }
          if (reg && reg.showNotification) {
            await reg.showNotification(title, options);
            return;
          }
        }
      } catch (swErr) {
        console.warn("[Notificação SW]", swErr);
      }

      // 2. Fallback para desktop se Service Worker não estiver ativo
      try {
        new Notification(title, options);
      } catch (e) {
        console.warn("[Notificação Nativa]", e);
      }
    }
  }
}

window.soundManager = new SoundNotificationManager();
