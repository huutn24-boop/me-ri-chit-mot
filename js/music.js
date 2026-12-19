// Nhạc nền Giáng sinh luôn bật:
// - Ưu tiên phát file MP3 nếu người dùng cấu hình `musicUrl` trong config.js
// - Nếu để trống (hoặc file MP3 lỗi), phát giai điệu hộp nhạc "We Wish You a Merry Christmas" bằng Web Audio API
// - Tự động phát ngay khi tải trang; nếu trình duyệt chặn autoplay, mở khóa ngay ở lần chạm đầu tiên của người dùng
(function () {
  const cfg = window.CHRISTMAS_CONFIG || {};
  const musicUrl = typeof cfg.musicUrl === "string" ? cfg.musicUrl.trim() : "";

  let useFallback = !musicUrl;
  let audioEl = null;
  let audioCtx = null;
  let masterGain = null;
  let loopTimer = null;
  let activeNodes = [];
  let unlocked = false;
  let mp3PlayPending = false;
  let listenersArmed = false;
  let hintTimer = null;
  let hintDelayTimer = null;
  let audioUnlockedOnIOS = false;

  // Tần số nốt nhạc (C4–F5)
  const N = {
    C4: 261.63,
    D4: 293.66,
    E4: 329.63,
    F4: 349.23,
    G4: 392.0,
    A4: 440.0,
    As4: 466.16,
    B4: 493.88,
    C5: 523.25,
    D5: 587.33,
    E5: 659.25,
    F5: 698.46,
    R: 0
  };

  // Giai điệu hộp nhạc êm ái (nốt, độ dài tính theo phách)
  const MELODY = [
    [N.C4, 1],
    [N.F4, 1], [N.F4, 0.5], [N.G4, 0.5], [N.F4, 0.5], [N.E4, 0.5],
    [N.D4, 1], [N.D4, 1], [N.D4, 1],
    [N.G4, 1], [N.G4, 0.5], [N.A4, 0.5], [N.G4, 0.5], [N.F4, 0.5],
    [N.E4, 1], [N.C4, 1], [N.C4, 1],
    [N.A4, 1], [N.A4, 0.5], [N.As4, 0.5], [N.A4, 0.5], [N.G4, 0.5],
    [N.F4, 1], [N.D4, 1], [N.C4, 0.5], [N.C4, 0.5],
    [N.D4, 1], [N.G4, 1], [N.E4, 1],
    [N.F4, 2.5], [N.R, 0.8]
  ];

  const UNLOCK_EVENTS = ["pointerdown", "touchstart", "touchend", "click", "keydown"];

  function showMusicHint() {
    if (unlocked || hintTimer) return;
    const toast = document.getElementById("toast");
    if (!toast || !toast.hidden) return;
    toast.dataset.source = "music";
    toast.textContent = "Chạm vào màn hình để bật nhạc Giáng sinh ♪";
    toast.hidden = false;
    hintTimer = window.setTimeout(() => {
      hintTimer = null;
      if (toast.dataset.source === "music") {
        toast.hidden = true;
        delete toast.dataset.source;
      }
    }, 4500);
  }

  function scheduleMusicHint() {
    if (unlocked || hintTimer || hintDelayTimer) return;
    hintDelayTimer = window.setTimeout(() => {
      hintDelayTimer = null;
      if (unlocked) return;
      if (useFallback && audioCtx && audioCtx.state === "running") return;
      if (!useFallback && audioEl && !audioEl.paused) return;
      showMusicHint();
    }, 350);
  }

  function hideMusicHint() {
    if (hintDelayTimer) {
      clearTimeout(hintDelayTimer);
      hintDelayTimer = null;
    }
    if (hintTimer) {
      clearTimeout(hintTimer);
      hintTimer = null;
    }
    const toast = document.getElementById("toast");
    if (toast && toast.dataset.source === "music") {
      toast.hidden = true;
      delete toast.dataset.source;
    }
  }

  function armUnlockListeners() {
    if (listenersArmed) return;
    listenersArmed = true;
    UNLOCK_EVENTS.forEach((evt) => {
      window.addEventListener(evt, onUserGesture, { capture: true, passive: true });
    });
  }

  function disarmUnlockListeners() {
    if (!listenersArmed) return;
    listenersArmed = false;
    UNLOCK_EVENTS.forEach((evt) => {
      window.removeEventListener(evt, onUserGesture, { capture: true });
    });
  }

  function markPlaying() {
    unlocked = true;
    hideMusicHint();
    disarmUnlockListeners();
  }

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      audioCtx = new AudioCtx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.85;
      masterGain.connect(audioCtx.destination);

      audioCtx.onstatechange = () => {
        if (!useFallback) return;
        if (audioCtx.state === "running" && !document.hidden) {
          markPlaying();
          if (!loopTimer) scheduleMusicBox();
        } else {
          stopMusicBoxLoop();
          if (audioCtx.state !== "running" && !document.hidden) {
            armUnlockListeners();
          }
        }
      };
    }
    return audioCtx;
  }

  function unlockSilentBuffer(ctx) {
    if (audioUnlockedOnIOS) return;
    try {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      audioUnlockedOnIOS = true;
    } catch (_) {}
  }

  function stopMusicBoxLoop() {
    if (loopTimer) {
      clearTimeout(loopTimer);
      loopTimer = null;
    }
    activeNodes.forEach((node) => {
      try {
        node.stop();
      } catch (_) {}
      try {
        node.disconnect();
      } catch (_) {}
    });
    activeNodes = [];
  }

  function scheduleMusicBox() {
    if (!useFallback || document.hidden || loopTimer) return;
    const ctx = ensureAudioCtx();
    if (!ctx || ctx.state !== "running") return;

    const beat = 0.56;
    let time = ctx.currentTime + 0.08;
    const scheduled = [];

    MELODY.forEach(([freq, beats]) => {
      const dur = beats * beat;
      if (freq > 0) {
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();
        const overtoneGain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, time);
        overtone.type = "triangle";
        overtone.frequency.setValueAtTime(freq * 2, time);

        overtoneGain.gain.setValueAtTime(0.06, time);

        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.exponentialRampToValueAtTime(0.095, time + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0008, time + Math.max(0.28, dur * 1.45));

        osc.connect(gain);
        overtone.connect(overtoneGain);
        overtoneGain.connect(gain);
        gain.connect(masterGain || ctx.destination);

        osc.start(time);
        overtone.start(time);
        const stopAt = time + Math.max(0.32, dur * 1.5);
        osc.stop(stopAt);
        overtone.stop(stopAt);

        scheduled.push(osc, overtone);
      }
      time += dur;
    });

    activeNodes = scheduled;

    const totalMs = Math.max(1500, (time - ctx.currentTime) * 1000);
    loopTimer = window.setTimeout(() => {
      loopTimer = null;
      activeNodes = [];
      scheduleMusicBox();
    }, totalMs);
  }

  function startMusicBox(fromGesture) {
    const ctx = ensureAudioCtx();
    if (!ctx) return;

    if (fromGesture) {
      unlockSilentBuffer(ctx);
    }

    if (ctx.state === "running") {
      markPlaying();
      if (!loopTimer) scheduleMusicBox();
      return;
    }

    if (!fromGesture) {
      scheduleMusicHint();
    }

    const resumePromise = ctx.resume();
    if (resumePromise && typeof resumePromise.then === "function") {
      resumePromise
        .then(() => {
          if (ctx.state === "running") {
            markPlaying();
            if (!loopTimer) scheduleMusicBox();
          } else {
            armUnlockListeners();
          }
        })
        .catch(() => {
          armUnlockListeners();
        });
    } else {
      armUnlockListeners();
    }
  }

  function fallbackToMusicBox(fromGesture) {
    if (useFallback) return;
    useFallback = true;
    mp3PlayPending = false;
    if (audioEl) {
      try {
        audioEl.pause();
      } catch (_) {}
    }
    startMusicBox(fromGesture);
  }

  function startMp3(fromGesture) {
    if (useFallback || !musicUrl) {
      startMusicBox(fromGesture);
      return;
    }

    if (!audioEl) {
      audioEl = new Audio(musicUrl);
      audioEl.loop = true;
      audioEl.preload = "auto";
      audioEl.volume = 0.55;
      audioEl.setAttribute("playsinline", "");
      audioEl.addEventListener("error", () => {
        fallbackToMusicBox(false);
      });
    }

    if (!audioEl.paused) {
      markPlaying();
      return;
    }

    if (mp3PlayPending) return;
    mp3PlayPending = true;

    if (!fromGesture) {
      scheduleMusicHint();
    }

    const playPromise = audioEl.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          mp3PlayPending = false;
          markPlaying();
        })
        .catch((err) => {
          mp3PlayPending = false;
          if (err && (err.name === "NotAllowedError" || err.name === "AbortError")) {
            armUnlockListeners();
          } else {
            fallbackToMusicBox(fromGesture);
          }
        });
    } else {
      mp3PlayPending = false;
      if (!audioEl.paused) {
        markPlaying();
      } else {
        armUnlockListeners();
      }
    }
  }

  function start(fromGesture) {
    if (useFallback) {
      startMusicBox(fromGesture);
    } else {
      startMp3(fromGesture);
    }
  }

  function onUserGesture() {
    start(true);
  }

  // Duy trì nhạc ổn định khi chuyển tab hoặc mở khóa lại màn hình điện thoại
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (useFallback) stopMusicBoxLoop();
      return;
    }
    if (useFallback) {
      if (audioCtx && audioCtx.state === "running") {
        if (!loopTimer) scheduleMusicBox();
      } else {
        startMusicBox(false);
      }
    } else if (audioEl && audioEl.paused) {
      startMp3(false);
    }
  });

  window.addEventListener("pageshow", () => {
    if (!document.hidden) start(false);
  });

  // Cố gắng bật nhạc ngay khi mở trang và dự phòng bằng lần chạm đầu tiên
  armUnlockListeners();
  start(false);
})();
