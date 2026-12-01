(() => {
  const STORAGE_KEY = 'centinel_alarm_muted';
  let audioCtx = null;
  let sirenInterval = null;
  let autoStopTimer = null;
  let activeNodes = [];
  let muted = false;

  try {
    muted = localStorage.getItem(STORAGE_KEY) === '1';
  } catch (e) {
    muted = false;
  }

  function ensureAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function stopOscillators() {
    if (sirenInterval) {
      clearInterval(sirenInterval);
      sirenInterval = null;
    }
    if (autoStopTimer) {
      clearTimeout(autoStopTimer);
      autoStopTimer = null;
    }
    activeNodes.forEach((node) => {
      try {
        node.stop();
      } catch (e) {}
      try {
        node.disconnect();
      } catch (e) {}
    });
    activeNodes = [];
  }

  function playDualToneBurst(ctx, durationSec, isTest) {
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = isTest ? 'sine' : 'sawtooth';
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (isTest) {
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1174.66, now + 0.14);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    } else {
      const steps = Math.max(2, Math.floor(durationSec / 0.25));
      for (let i = 0; i < steps; i++) {
        osc.frequency.setValueAtTime(i % 2 === 0 ? 920 : 640, now + i * 0.25);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.24, now + 0.04);
      gain.gain.setValueAtTime(0.24, now + Math.max(0.08, durationSec - 0.08));
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    }

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
    activeNodes.push(osc);
    osc.onended = () => {
      activeNodes = activeNodes.filter((n) => n !== osc);
    };
  }

  function startSiren() {
    if (muted) return;
    stopOscillators();
    const ctx = ensureAudioContext();
    if (!ctx) return;

    playDualToneBurst(ctx, 1.5, false);
    sirenInterval = setInterval(() => {
      if (muted) {
        stopOscillators();
        return;
      }
      const c = ensureAudioContext();
      if (c && c.state === 'running') {
        playDualToneBurst(c, 1.5, false);
      }
    }, 1800);

    autoStopTimer = setTimeout(() => {
      stopOscillators();
    }, 18000);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function hideBanner() {
    const el = document.getElementById('centinel-intrusion-banner');
    if (el) el.remove();
  }

  function showBanner(alarm) {
    hideBanner();
    const title = alarm && alarm.title ? alarm.title : '¡Intrusión en Área Restringida!';
    const location = alarm && alarm.location ? alarm.location : 'Cámara en Monitoreo';
    const time = alarm && alarm.time ? alarm.time : new Date().toLocaleTimeString();

    const banner = document.createElement('div');
    banner.id = 'centinel-intrusion-banner';
    banner.className = 'centinel-intrusion-banner';
    banner.innerHTML = `
      <div class="centinel-intrusion-icon">🚨</div>
      <div class="centinel-intrusion-body">
        <div class="centinel-intrusion-title">${escapeHtml(title)}</div>
        <div class="centinel-intrusion-meta">
          <span>📹 ${escapeHtml(location)}</span>
          <span>🕒 ${escapeHtml(time)}</span>
          ${muted ? '<span class="centinel-intrusion-muted-tag">🔇 Audio silenciado</span>' : ''}
        </div>
      </div>
      <button type="button" class="centinel-intrusion-ack-btn" id="centinel-intrusion-ack-btn">
        Silenciar / Reconocer
      </button>
    `;
    document.body.appendChild(banner);
    const ackBtn = document.getElementById('centinel-intrusion-ack-btn');
    if (ackBtn) {
      ackBtn.addEventListener('click', () => {
        stop();
      });
    }
  }

  function stop() {
    stopOscillators();
    hideBanner();
  }

  function syncButton() {
    const btn = document.getElementById('centinel-sound-toggle-btn');
    if (!btn) return;
    btn.classList.toggle('is-muted', muted);
    btn.textContent = muted ? '🔇 Alarma Silenciada' : '🔊 Alarma Activa';
    btn.title = muted
      ? 'Clic para activar el sonido de alarma'
      : 'Sonido de alarma activo (clic para silenciar)';
  }

  function toggleMute() {
    muted = !muted;
    try {
      localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch (e) {}
    if (muted) {
      stopOscillators();
    } else {
      const ctx = ensureAudioContext();
      if (ctx) {
        playDualToneBurst(ctx, 0.35, true);
      }
    }
    syncButton();
    return muted;
  }

  function test() {
    const ctx = ensureAudioContext();
    if (ctx) {
      playDualToneBurst(ctx, 0.55, true);
    }
  }

  function trigger(alarm) {
    showBanner(alarm);
    if (!muted) {
      startSiren();
    }
  }

  // Unlock AudioContext automatically on the user's first interaction
  const unlockOnce = () => {
    ensureAudioContext();
    document.removeEventListener('pointerdown', unlockOnce);
    document.removeEventListener('keydown', unlockOnce);
  };
  document.addEventListener('pointerdown', unlockOnce, { passive: true });
  document.addEventListener('keydown', unlockOnce, { passive: true });

  window.__centinelAlarm = {
    isMuted: () => muted,
    toggleMute,
    test,
    trigger,
    stop,
    syncButton,
  };
})();
