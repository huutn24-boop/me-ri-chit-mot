// Nhạc nền Giáng sinh luôn bật:
// - Ưu tiên phát file MP3 nếu người dùng cấu hình `musicUrl` trong config.js
// - Nếu để trống (hoặc file MP3 lỗi), phát giai điệu hộp nhạc "Silent Night" (Đêm Thánh Vô Cùng)
//   kèm hợp âm arpeggio & nền ấm nhẹ nhàng bằng Web Audio API
// - Tự động phát ngay khi tải trang; nếu trình duyệt chặn autoplay, mở khóa ngay ở lần chạm đầu tiên của người dùng
(function () {
  const cfg = window.CHRISTMAS_CONFIG || {};
  const musicUrl = typeof cfg.musicUrl === "string" ? cfg.musicUrl.trim() : "";

  let useFallback = !musicUrl;
  let audioEl = null;
  let audioCtx = null;
  let masterGain = null;
  let dryGain = null;
  let wetGain = null;
  let loopGain = null;
  let loopTimer = null;
  let activeNodes = [];
  let unlocked = false;
  let mp3PlayPending = false;
  let listenersArmed = false;

  // Tần số nốt nhạc (F3–F6, giọng Đô trưởng ấm áp cho hộp nhạc)
  const N = {
    F3: 174.61,
    G3: 196.0,
    B3: 246.94,
    C4: 261.63,
    D4: 293.66,
    E4: 329.63,
    F4: 349.23,
    G4: 392.0,
    A4: 440.0,
    C5: 523.25,
    D5: 587.33,
    E5: 659.25,
    F5: 698.46,
    G5: 783.99,
    A5: 880.0,
    B5: 987.77,
    C6: 1046.5,
    D6: 1174.66,
    E6: 1318.51,
    F6: 1396.91,
    R: 0
  };

  // Hợp âm nền (arpeggio dịu dàng + pad trầm ấm)
  const CHORDS = {
    C: { arp: [N.C4, N.E4, N.G4], pad: [N.C4, N.G4] },
    G7: { arp: [N.B3, N.F4, N.G4], pad: [N.G3, N.F4] },
    F: { arp: [N.C4, N.F4, N.A4], pad: [N.F3, N.C4] }
  };

  // "Silent Night" (Stille Nacht) — nhịp 3/4, 24 ô nhịp, mỗi ô 3 phách
  const BARS = [
    // Si-lent night, ho-ly night
    { chord: "C", notes: [[N.G5, 1.5], [N.A5, 0.5], [N.G5, 1]] },
    { chord: "C", notes: [[N.E5, 3]] },
    { chord: "C", notes: [[N.G5, 1.5], [N.A5, 0.5], [N.G5, 1]] },
    { chord: "C", notes: [[N.E5, 3]] },
    // All is calm, all is bright
    { chord: "G7", notes: [[N.D6, 2], [N.D6, 1]] },
    { chord: "G7", notes: [[N.B5, 3]] },
    { chord: "C", notes: [[N.C6, 2], [N.C6, 1]] },
    { chord: "C", notes: [[N.G5, 3]] },
    // Round yon vir-gin, mo-ther and child
    { chord: "F", notes: [[N.A5, 2], [N.A5, 1]] },
    { chord: "F", notes: [[N.C6, 1.5], [N.B5, 0.5], [N.A5, 1]] },
    { chord: "C", notes: [[N.G5, 1.5], [N.A5, 0.5], [N.G5, 1]] },
    { chord: "C", notes: [[N.E5, 3]] },
    // Ho-ly in-fant so ten-der and mild
    { chord: "F", notes: [[N.A5, 2], [N.A5, 1]] },
    { chord: "F", notes: [[N.C6, 1.5], [N.B5, 0.5], [N.A5, 1]] },
    { chord: "C", notes: [[N.G5, 1.5], [N.A5, 0.5], [N.G5, 1]] },
    { chord: "C", notes: [[N.E5, 3]] },
    // Sleep in hea-ven-ly peace
    { chord: "G7", notes: [[N.D6, 2], [N.D6, 1]] },
    { chord: "G7", notes: [[N.F6, 1.5], [N.D6, 0.5], [N.B5, 1]] },
    { chord: "C", notes: [[N.C6, 3]] },
    { chord: "C", notes: [[N.E6, 3]] },
    // Sleep in hea-ven-ly peace
    { chord: "C", notes: [[N.C6, 1], [N.G5, 0.5], [N.E5, 1.5]] },
    { chord: "G7", notes: [[N.G5, 1.5], [N.F5, 0.5], [N.D5, 1]] },
    // Nốt kết êm ái & khoảng thở trước khi lặp lại
    { chord: "C", notes: [[N.C5, 3]], isEnding: true },
    { chord: "C", notes: [[N.R, 3]], isRest: true }
  ];

  const UNLOCK_EVENTS = ["pointerdown", "pointerup", "touchstart", "touchend", "click", "keydown"];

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
    disarmUnlockListeners();
  }

  // Tạo không gian vọng phòng ấm (reverb) nhẹ bằng impulse response tổng hợp
  function createReverbImpulse(ctx, seconds = 2.1, decay = 2.6) {
    const length = Math.floor(ctx.sampleRate * seconds);
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let smooth = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const noise = (Math.random() * 2 - 1) * env;
        smooth = smooth * 0.65 + noise * 0.35;
        data[i] = smooth;
      }
    }
    return impulse;
  }

  function ensureAudioCtx() {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      audioCtx = new AudioCtx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = 0.82;

      // Nén động rất nhẹ để tránh vỡ tiếng khi chồng nốt & hợp âm
      let outputNode = masterGain;
      if (typeof audioCtx.createDynamicsCompressor === "function") {
        const comp = audioCtx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 3;
        comp.attack.value = 0.015;
        comp.release.value = 0.25;
        masterGain.connect(comp);
        outputNode = comp;
      }
      outputNode.connect(audioCtx.destination);

      dryGain = audioCtx.createGain();
      dryGain.gain.value = 0.9;
      dryGain.connect(masterGain);

      wetGain = audioCtx.createGain();
      wetGain.gain.value = 0.26;
      try {
        const convolver = audioCtx.createConvolver();
        convolver.buffer = createReverbImpulse(audioCtx);
        convolver.connect(wetGain);
        wetGain.connect(masterGain);
        wetGain._convolver = convolver;
      } catch (_) {
        wetGain = null;
      }

      audioCtx.onstatechange = () => {
        if (!useFallback) return;
        if (audioCtx.state === "running" && !document.hidden) {
          markPlaying();
          if (!loopTimer) scheduleMusicBox();
        } else {
          unlocked = false;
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
    try {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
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
    if (loopGain) {
      try {
        loopGain.disconnect();
      } catch (_) {}
      loopGain = null;
    }
  }

  // Nốt giai điệu kiểu hộp nhạc (dịu, trong trẻo, không chói ở quãng cao)
  function playMusicBoxNote(ctx, dest, freq, startTime, dur, scheduled) {
    const isHigh = freq > 1000;
    const peak = isHigh ? 0.068 : 0.082;
    const ring = Math.max(0.6, dur * 1.85);

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const sparkle = ctx.createOscillator();
    const gain = ctx.createGain();
    const overtoneGain = ctx.createGain();
    const sparkleGain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, startTime);

    overtone.type = "sine";
    overtone.frequency.setValueAtTime(freq * 2, startTime);
    overtoneGain.gain.setValueAtTime(isHigh ? 0.07 : 0.14, startTime);
    overtoneGain.gain.exponentialRampToValueAtTime(0.001, startTime + Math.min(ring, 0.9));

    sparkle.type = "triangle";
    sparkle.frequency.setValueAtTime(freq * 3, startTime);
    sparkleGain.gain.setValueAtTime(isHigh ? 0.01 : 0.024, startTime);
    sparkleGain.gain.exponentialRampToValueAtTime(0.0005, startTime + 0.18);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peak, startTime + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0005, startTime + ring);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    sparkle.connect(sparkleGain);
    sparkleGain.connect(gain);
    gain.connect(dest);

    const stopAt = startTime + ring + 0.06;
    [osc, overtone, sparkle].forEach((node) => {
      node.start(startTime);
      node.stop(stopAt);
      scheduled.push(node);
    });
  }

  // Nốt hợp âm rải nhẹ (như đàn hạc / celesta nhỏ)
  function playArpNote(ctx, dest, freq, startTime, ring, peak, scheduled) {
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const gain = ctx.createGain();
    const subGain = ctx.createGain();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, startTime);
    sub.type = "sine";
    sub.frequency.setValueAtTime(freq * 2, startTime);
    subGain.gain.setValueAtTime(0.06, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(peak, startTime + 0.032);
    gain.gain.exponentialRampToValueAtTime(0.0004, startTime + ring);

    osc.connect(gain);
    sub.connect(subGain);
    subGain.connect(gain);
    gain.connect(dest);

    const stopAt = startTime + ring + 0.05;
    osc.start(startTime);
    sub.start(startTime);
    osc.stop(stopAt);
    sub.stop(stopAt);
    scheduled.push(osc, sub);
  }

  // Lớp nền êm nhẹ nối liền các ô nhịp cùng hợp âm
  function playPadChord(ctx, dest, freqs, startTime, dur, scheduled) {
    const gain = ctx.createGain();
    const fadeIn = Math.min(0.45, dur * 0.28);
    const fadeOut = Math.min(0.7, dur * 0.32);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(0.02, startTime + fadeIn);
    gain.gain.setValueAtTime(0.02, Math.max(startTime + fadeIn, startTime + dur - fadeOut));
    gain.gain.linearRampToValueAtTime(0.0001, startTime + dur);
    gain.connect(dest);

    freqs.forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startTime);
      osc.connect(gain);
      osc.start(startTime);
      osc.stop(startTime + dur + 0.08);
      scheduled.push(osc);
    });
  }

  function scheduleMusicBox() {
    if (!useFallback || document.hidden || loopTimer) return;
    const ctx = ensureAudioCtx();
    if (!ctx || ctx.state !== "running") return;

    const bus = ctx.createGain();
    bus.gain.value = 1;
    bus.connect(dryGain || masterGain || ctx.destination);
    if (wetGain && wetGain._convolver) {
      bus.connect(wetGain._convolver);
    }
    loopGain = bus;

    const beat = 0.62;
    const barDur = beat * 3;
    const startOrigin = ctx.currentTime + 0.1;
    let barTime = startOrigin;
    const scheduled = [];

    // Gom các ô nhịp liền kề cùng hợp âm cho lớp pad mượt mà
    for (let i = 0; i < BARS.length; ) {
      const bar = BARS[i];
      if (bar.isRest) {
        i += 1;
        continue;
      }
      let spanEnd = i + 1;
      while (spanEnd < BARS.length && !BARS[spanEnd].isRest && BARS[spanEnd].chord === bar.chord) {
        spanEnd += 1;
      }
      const chordDef = CHORDS[bar.chord];
      if (chordDef) {
        playPadChord(
          ctx,
          bus,
          chordDef.pad,
          startOrigin + i * barDur,
          (spanEnd - i) * barDur,
          scheduled
        );
      }
      i = spanEnd;
    }

    BARS.forEach((bar) => {
      const chordDef = CHORDS[bar.chord];

      // Rải hợp âm nhẹ nhàng theo từng phách (riêng ô kết rải chậm 3 nốt ngân dài)
      if (chordDef && !bar.isRest) {
        if (bar.isEnding) {
          chordDef.arp.forEach((freq, idx) => {
            playArpNote(ctx, bus, freq, barTime + idx * 0.11, barDur * 1.78, 0.032, scheduled);
          });
        } else {
          chordDef.arp.forEach((freq, idx) => {
            playArpNote(ctx, bus, freq, barTime + idx * beat, beat * 3.4, 0.028, scheduled);
          });
        }
      }

      // Giai điệu chính
      let noteTime = barTime;
      bar.notes.forEach(([freq, beats]) => {
        const dur = beats * beat;
        if (freq > 0) {
          playMusicBoxNote(ctx, bus, freq, noteTime, dur, scheduled);
        }
        noteTime += dur;
      });

      barTime += barDur;
    });

    activeNodes = scheduled;

    const totalMs = Math.max(2000, (barTime - ctx.currentTime) * 1000);
    loopTimer = window.setTimeout(() => {
      loopTimer = null;
      activeNodes = [];
      if (loopGain === bus) {
        try {
          bus.disconnect();
        } catch (_) {}
        loopGain = null;
      }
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
