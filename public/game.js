(function () {
  'use strict';

  const MODES = {
    precision: { count: 1, size: 60, lifetime: 2000, moving: false },
    reflex:    { count: 1, size: 30, lifetime: 800,  moving: false },
    moving:    { count: 3, size: 40, lifetime: 2000, moving: true  },
  };

  let nickname, mode, cfg, sens;
  let hits = 0, misses = 0, score = 0, timeLeft = 60;
  let targets = [];
  let timerInterval = null, rafId = null;
  let speed = 2, elapsed = 0;
  let over = false, started = false, running = false;
  let savedAcc = 0;
  let crossX = 0, crossY = 0;

  // ── init ──────────────────────────────────────
  function init() {
    nickname = sessionStorage.getItem('nickname');
    mode     = sessionStorage.getItem('mode');
    if (!nickname || !mode || !MODES[mode]) {
      window.location.href = 'index.html'; return;
    }
    cfg  = MODES[mode];
    sens = parseFloat(localStorage.getItem('sensitivity') || '1.0');

    document.getElementById('hud-mode').textContent  = mode.toUpperCase();
    document.getElementById('start-mode').textContent = mode.toUpperCase();
    updateHUD();

    // Center crosshair on arena
    const a = getArena();
    const { width, height } = a.getBoundingClientRect();
    crossX = width / 2; crossY = height / 2;

    // Pointer lock + mouse
    document.getElementById('start-overlay').addEventListener('click', () => {
      getArena().requestPointerLock();
    });
    document.addEventListener('pointerlockchange', onLockChange);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mousedown', onMouseDown);

    // Pause modal
    document.getElementById('btn-resume').addEventListener('click', () => {
      getArena().requestPointerLock();
    });
    document.getElementById('btn-quit').addEventListener('click', () => {
      window.location.href = 'index.html';
    });

    // Result modal
    document.getElementById('btn-retry').addEventListener('click', () => {
      window.location.href = 'index.html';
    });
    document.getElementById('btn-save').addEventListener('click', saveScore);
  }

  // ── pointer lock ──────────────────────────────
  function onLockChange() {
    const locked = document.pointerLockElement === getArena();
    document.getElementById('crosshair').style.display = locked ? 'block' : 'none';

    if (locked) {
      if (!started && !over) {
        // First lock — start game
        document.getElementById('start-overlay').style.display = 'none';
        started = true; running = true;
        startTimer();
        for (let i = 0; i < cfg.count; i++) spawnTarget();
        if (cfg.moving) rafId = requestAnimationFrame(moveTick);
      } else if (started && !running && !over) {
        // Resumed from pause
        running = true;
        document.getElementById('pause-modal').classList.remove('visible');
        if (cfg.moving) rafId = requestAnimationFrame(moveTick);
      }
    } else {
      if (started && running && !over) {
        // Escaped → pause
        running = false;
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        document.getElementById('pause-modal').classList.add('visible');
      }
    }
  }

  // ── mouse ─────────────────────────────────────
  function onMouseMove(e) {
    if (document.pointerLockElement !== getArena()) return;
    const a = getArena();
    const { width, height } = a.getBoundingClientRect();
    crossX = Math.max(0, Math.min(width,  crossX + e.movementX * sens));
    crossY = Math.max(0, Math.min(height, crossY + e.movementY * sens));
    const ch = document.getElementById('crosshair');
    ch.style.left = crossX + 'px';
    ch.style.top  = crossY + 'px';
  }

  function onMouseDown(e) {
    if (document.pointerLockElement !== getArena()) return;
    if (e.button !== 0 || over || !running) return;
    shoot();
  }

  // ── game logic ────────────────────────────────
  function startTimer() {
    timerInterval = setInterval(() => {
      if (!running) return;
      timeLeft--;
      elapsed++;

      if (cfg.moving && elapsed % 10 === 0) {
        speed += 0.2;
        targets.forEach(t => {
          const mag = Math.hypot(t.vx, t.vy);
          if (mag > 0) { t.vx = (t.vx / mag) * speed; t.vy = (t.vy / mag) * speed; }
        });
      }

      updateHUD();
      if (timeLeft <= 10) document.getElementById('hud-timer').classList.add('warn');
      if (timeLeft <= 0)  endGame();
    }, 1000);
  }

  function updateHUD() {
    document.getElementById('hud-timer').textContent = String(timeLeft).padStart(2, '0') + 's';
    document.getElementById('hud-score').textContent = score;
    const total = hits + misses;
    document.getElementById('hud-acc').textContent = total > 0
      ? Math.round(hits / total * 100) + '%' : '--%';
  }

  function getArena() { return document.getElementById('arena'); }

  function spawnTarget() {
    if (over) return;
    const a = getArena();
    const { width, height } = a.getBoundingClientRect();
    const s = cfg.size, pad = 12;

    const x = pad + Math.random() * (width  - s - pad * 2);
    const y = pad + Math.random() * (height - s - pad * 2);

    const el = document.createElement('div');
    el.className = 'target';
    el.style.cssText = `width:${s}px;height:${s}px;left:${x}px;top:${y}px`;

    const angle = Math.random() * Math.PI * 2;
    const t = { el, x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, dead: false, timerId: null };
    t.timerId = setTimeout(() => missTarget(t), cfg.lifetime);

    targets.push(t);
    a.appendChild(el);
    requestAnimationFrame(() => el.classList.add('visible'));
  }

  function shoot() {
    let hit = false;
    for (const t of [...targets]) {
      const cx = t.x + cfg.size / 2;
      const cy = t.y + cfg.size / 2;
      if (Math.hypot(crossX - cx, crossY - cy) <= cfg.size / 2) {
        hitTarget(t); hit = true; break;
      }
    }
    if (!hit) {
      misses++;
      updateHUD();
      flashMiss(crossX, crossY);
    }
  }

  function removeTarget(t, wasHit) {
    if (t.dead) return false;
    t.dead = true;
    clearTimeout(t.timerId);
    targets = targets.filter(x => x !== t);
    t.el.classList.add(wasHit ? 'hit' : 'miss');
    setTimeout(() => t.el.remove(), 320);
    return true;
  }

  function hitTarget(t) {
    if (!removeTarget(t, true)) return;
    hits++; score += 10;
    updateHUD();
    if (!over) setTimeout(spawnTarget, cfg.moving ? 180 : 0);
  }

  function missTarget(t) {
    if (!removeTarget(t, false)) return;
    misses++;
    updateHUD();
    if (!over) setTimeout(spawnTarget, cfg.moving ? 180 : 0);
  }

  function flashMiss(x, y) {
    const a = getArena();
    const el = document.createElement('div');
    el.className  = 'miss-flash';
    el.style.left = x + 'px';
    el.style.top  = y + 'px';
    a.appendChild(el);
    setTimeout(() => el.remove(), 420);
  }

  function moveTick() {
    if (over || !running) { rafId = null; return; }
    const a = getArena();
    const { width, height } = a.getBoundingClientRect();
    const s = cfg.size;
    for (const t of targets) {
      t.x += t.vx; t.y += t.vy;
      if (t.x < 0)          { t.x = 0;          t.vx =  Math.abs(t.vx); }
      if (t.x > width  - s) { t.x = width  - s; t.vx = -Math.abs(t.vx); }
      if (t.y < 0)          { t.y = 0;          t.vy =  Math.abs(t.vy); }
      if (t.y > height - s) { t.y = height - s; t.vy = -Math.abs(t.vy); }
      t.el.style.left = t.x + 'px';
      t.el.style.top  = t.y + 'px';
    }
    rafId = requestAnimationFrame(moveTick);
  }

  function endGame() {
    over = true; running = false;
    clearInterval(timerInterval);
    if (rafId) cancelAnimationFrame(rafId);
    if (document.pointerLockElement) document.exitPointerLock();

    targets.forEach(t => { t.dead = true; clearTimeout(t.timerId); t.el.remove(); });
    targets = [];

    const total = hits + misses;
    savedAcc = total > 0 ? Math.round(hits / total * 100) : 0;

    document.getElementById('res-score').textContent  = score;
    document.getElementById('res-acc').textContent    = savedAcc + '%';
    document.getElementById('res-hits').textContent   = hits;
    document.getElementById('res-misses').textContent = misses;
    document.getElementById('modal').classList.add('visible');
  }

  async function saveScore() {
    const btn = document.getElementById('btn-save');
    btn.disabled = true; btn.textContent = 'SALVANDO...';
    try {
      const r = await fetch('/api/scores', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname, mode, score, accuracy: savedAcc }),
      });
      if (r.ok) {
        btn.textContent = 'SALVO ✓';
        setTimeout(() => window.location.href = 'leaderboard.html', 900);
      } else {
        btn.textContent = 'ERRO — TENTE DE NOVO'; btn.disabled = false;
      }
    } catch {
      btn.textContent = 'ERRO — TENTE DE NOVO'; btn.disabled = false;
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
