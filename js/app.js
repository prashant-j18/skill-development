/* ============================================================
   NumConvert - Main Application Controller
   Connects Converter, Animator, Learning Mode, Quiz, History,
   PDF Export, Voice Narration, Theme, and Routing.
   ============================================================ */
(function () {
  'use strict';

  const NC = window.NumConvert;
  const icon = NC.icon;
  const storage = NC.storage;
  const data = NC.data;

  // ---------- App State ----------
  const state = {
    page: 'home',
    theme: storage.getTheme(),
    learningMode: storage.getLearningMode(),
    currentConversion: null,
    methodIndex: 0,
    // Step animation state
    animTotalSteps: 0,
    animVisibleStep: 0, // 0 = reset, 1..N = step reveal, N = all visible
    animPlaying: false,
    animTimer: null,
    animSpeedMs: 850,
    // Quiz state
    quizQuestion: null,
    quizAnswered: false,
    quizLastResult: null,
    // History filter state
    historyQuery: '',
    historyFrom: 'all',
    historyTo: 'all',
    confirmClearHistory: false
  };

  // ---------- Helpers ----------
  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(message, type) {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast';
    const ic = type === 'error' ? 'alertCircle' : 'checkCircle';
    el.innerHTML = `${icon(ic, 'icon-sm')}<span>${esc(message)}</span>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 0.2s ease';
      setTimeout(() => el.remove(), 220);
    }, 2600);
  }

  function copyText(text, label) {
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast(`Copied ${label || 'result'}!`);
      } catch {
        showToast('Could not copy to clipboard', 'error');
      }
      document.body.removeChild(ta);
    };

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        () => showToast(`Copied ${label || 'result'}!`),
        fallback
      );
    } else {
      fallback();
    }
  }

  function formatTimeAgo(ts) {
    const diff = Math.floor((Date.now() - ts) / 1000);
    if (diff < 10) return 'just now';
    if (diff < 60) return `${diff}s ago`;
    const mins = Math.floor(diff / 60);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return new Date(ts).toLocaleDateString();
  }

  function hydrateIcons(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-icon]').forEach((el) => {
      const name = el.getAttribute('data-icon');
      const size = el.getAttribute('data-icon-size') || '';
      el.innerHTML = icon(name, size);
    });
  }

  // ---------- Theme ----------
  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    storage.setTheme(state.theme);
    const themeIcon = document.getElementById('themeIcon');
    if (themeIcon) {
      themeIcon.innerHTML = icon(state.theme === 'dark' ? 'sun' : 'moon');
    }
    const btn = document.getElementById('themeToggle');
    if (btn) {
      btn.setAttribute('aria-label', state.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
    }
  }

  // ---------- Navigation ----------
  const PAGES = ['home', 'steps', 'learn', 'practice', 'history', 'about'];

  function navigateTo(page, updateHash) {
    const target = PAGES.includes(page) ? page : 'home';
    state.page = target;

    PAGES.forEach((p) => {
      const section = document.getElementById(`page-${p}`);
      if (section) section.classList.toggle('active', p === target);
    });

    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-nav') === target);
    });

    if (updateHash !== false) {
      history.replaceState(null, '', `#${target}`);
    }

    if (target === 'steps') renderDedicatedStepsPage();
    if (target === 'history') renderHistoryPage();
    if (target === 'practice') renderQuizPage();
    if (target === 'about') renderAboutTestMatrix();

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function updateHistoryBadge() {
    const badge = document.getElementById('navHistoryCount');
    if (badge) badge.textContent = String(storage.getHistory().length);
  }

  // ---------- Animation Helpers ----------
  function countMethodSteps(method) {
    if (!method || !method.phases) return 0;
    return method.phases.reduce((sum, phase) => {
      if (phase.type === 'division') return sum + phase.steps.length;
      if (phase.type === 'multiplication') return sum + phase.steps.length;
      if (phase.type === 'bin-to-group') return sum + phase.groups.length;
      if (phase.type === 'group-to-bin') return sum + phase.groups.length;
      return sum + 1;
    }, 0);
  }

  function stopAnimation() {
    if (state.animTimer) {
      clearInterval(state.animTimer);
      state.animTimer = null;
    }
    state.animPlaying = false;
  }

  function startAnimation() {
    if (!state.currentConversion) return;
    const total = state.animTotalSteps;
    if (total <= 0) return;

    stopAnimation();
    if (state.animVisibleStep >= total) {
      state.animVisibleStep = 0;
    }
    state.animPlaying = true;

    const tick = () => {
      if (state.animVisibleStep < total) {
        state.animVisibleStep += 1;
        refreshActiveStepsView();
      }
      if (state.animVisibleStep >= total) {
        stopAnimation();
        refreshActiveStepsView();
      }
    };

    tick();
    state.animTimer = setInterval(tick, state.animSpeedMs);
  }

  function refreshActiveStepsView() {
    if (state.currentConversion) {
      renderStepsInto('homeStepsArea', state.currentConversion, true);
      if (state.page === 'steps') {
        renderStepsInto('dedicatedStepsArea', state.currentConversion, true);
      }
    }
  }

  // ---------- Input Validation Hint ----------
  function updateAllowedHint() {
    const fromBase = Number(document.getElementById('fromBaseSelect').value);
    const meta = NC.getBaseMeta(fromBase);
    const hint = document.getElementById('allowedDigitsHint');
    const input = document.getElementById('numberInput');
    if (hint && meta) hint.textContent = meta.allowedText;
    if (input && meta) input.placeholder = `e.g. ${meta.example}`;
  }

  function showInputError(msg) {
    const box = document.getElementById('inputError');
    const text = document.getElementById('inputErrorText');
    const input = document.getElementById('numberInput');
    if (!box || !text || !input) return;
    if (msg) {
      text.textContent = msg;
      box.classList.add('show');
      input.classList.add('invalid');
    } else {
      text.textContent = '';
      box.classList.remove('show');
      input.classList.remove('invalid');
    }
  }

  // ---------- Render Result & All-System Comparison ----------
  function renderResultCard(conv) {
    const container = document.getElementById('homeResultArea');
    if (!container) return;

    if (!conv || !conv.valid) {
      container.innerHTML = '';
      return;
    }

    const grouped = NC.formatGrouped(conv.result, conv.toBase);
    const showGrouped = grouped !== conv.result && conv.result.length > 4;
    const isSpk = NC.speech.isSpeaking();

    const tilesHtml = NC.BASE_LIST.map((b) => {
      const m = NC.getBaseMeta(b);
      const val = conv.allSystems[b];
      const len = val.replace('-', '').length;
      const isTarget = b === conv.toBase;
      const unitLabel = b === 2 ? (len === 1 ? 'bit' : 'bits') : (len === 1 ? 'digit' : 'digits');
      return `
        <div class="sys-tile ${isTarget ? 'is-target' : ''}">
          <div class="sys-tile-head">
            <span class="base-pill base-${m.color}">${m.name} (${b})</span>
            <button type="button" class="copy-mini" data-copy-val="${esc(val)}" data-copy-label="${esc(m.name)}" title="Copy ${esc(m.name)}">
              ${icon('copy', 'icon-sm')}
            </button>
          </div>
          <div class="sys-tile-val">${esc(val)}</div>
          <div class="sys-tile-foot">
            <span>${len} ${unitLabel}</span>
            ${isTarget ? '<strong style="color:var(--primary)">Active</strong>' : `<button type="button" class="copy-mini" style="font-size:0.72rem;font-weight:700;padding:2px 6px;" data-switch-to="${b}">Use →</button>`}
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="result-card">
        <div class="result-top">
          <span class="result-eyebrow">Conversion Result</span>
          <span class="result-equation-mini">(${esc(conv.cleanedInput)})<sub>${conv.fromBase}</sub> = (${esc(conv.result)})<sub>${conv.toBase}</sub></span>
        </div>

        <div class="result-value">${esc(conv.result)}<sub>${conv.toBase}</sub></div>

        <div class="result-meta">
          <span class="base-pill base-${conv.toMeta.color}">${esc(conv.toMeta.label)}</span>
          ${showGrouped ? `<span class="grouped-hint" title="Grouped for readability">${esc(grouped)}</span>` : ''}
        </div>

        <div class="result-toolbar">
          <button type="button" class="btn btn-primary btn-sm" id="copyResultBtn">
            ${icon('copy', 'icon-sm')}<span>Copy Result</span>
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="downloadPdfBtn">
            ${icon('download', 'icon-sm')}<span>Download PDF</span>
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="voiceBtn">
            ${icon(isSpk ? 'volumeX' : 'volume2', 'icon-sm')}<span>${isSpk ? 'Stop Audio' : 'Listen'}</span>
          </button>
          <button type="button" class="btn btn-secondary btn-sm" id="printBtn">
            ${icon('printer', 'icon-sm')}<span>Print</span>
          </button>
          <button type="button" class="btn btn-ghost btn-sm" id="openStepsPageBtn">
            ${icon('externalLink', 'icon-sm')}<span>Full View</span>
          </button>
        </div>

        ${conv.isNegative ? `
          <div class="notice-amber">
            ${icon('info', 'icon-sm')}
            <span>Negative number detected: we convert the positive magnitude <strong>${esc(conv.magnitude)}</strong> using standard base conversion rules, then attach the minus sign (<strong>−</strong>) to the final result.</span>
          </div>
        ` : ''}

        ${conv.isLargeInteger ? `
          <div class="notice-info">
            ${icon('shieldCheck', 'icon-sm')}
            <span>Large integer precision active: calculated with JavaScript <strong>BigInt</strong> so all digits remain 100% exact (no rounding errors).</span>
          </div>
        ` : ''}

        <div style="margin-top:20px;">
          <div class="field-label" style="margin-bottom:4px;">All-System Comparison</div>
          <div class="all-systems-grid">${tilesHtml}</div>
        </div>
      </div>
    `;

    // Bind result toolbar actions
    document.getElementById('copyResultBtn').addEventListener('click', () => copyText(conv.result, `${conv.toMeta.name} result`));
    document.getElementById('downloadPdfBtn').addEventListener('click', () => {
      NC.pdf.downloadConversionPdf(conv, state.methodIndex);
      showToast('PDF solution downloaded!');
    });
    document.getElementById('printBtn').addEventListener('click', () => window.print());
    document.getElementById('openStepsPageBtn').addEventListener('click', () => navigateTo('steps'));
    document.getElementById('voiceBtn').addEventListener('click', () => {
      if (!NC.speech.isSupported()) {
        showToast('Speech synthesis is not supported in this browser.', 'error');
        return;
      }
      NC.speech.speakConversion(conv, () => {
        const vb = document.getElementById('voiceBtn');
        if (vb) {
          const spk = NC.speech.isSpeaking();
          vb.innerHTML = `${icon(spk ? 'volumeX' : 'volume2', 'icon-sm')}<span>${spk ? 'Stop Audio' : 'Listen'}</span>`;
        }
      });
    });

    container.querySelectorAll('[data-copy-val]').forEach((btn) => {
      btn.addEventListener('click', () => copyText(btn.getAttribute('data-copy-val'), btn.getAttribute('data-copy-label')));
    });

    container.querySelectorAll('[data-switch-to]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById('toBaseSelect').value = btn.getAttribute('data-switch-to');
        performConversion(true);
      });
    });
  }

  // ---------- Render Step-by-Step HTML (Reusable!) ----------
  function renderStepsHtml(conv, methodIdx, visibleLimit, interactive) {
    const method = conv.methods[methodIdx] || conv.methods[0];
    if (!method) return '';

    const total = countMethodSteps(method);
    const limit = interactive ? Math.min(Math.max(visibleLimit, 0), total) : total;
    const pct = total > 0 ? Math.round((limit / total) * 100) : 100;
    let cursor = 0;

    const tabsHtml = conv.methods.length > 1 ? `
      <div class="method-tabs no-print">
        ${conv.methods.map((m, i) => `
          <button type="button" class="method-tab ${i === methodIdx ? 'active' : ''}" data-method-idx="${i}">
            <span>${esc(m.title)}</span>
            <span class="tab-tag">${esc(m.badge)}</span>
          </button>
        `).join('')}
      </div>
    ` : `<span class="base-pill base-dec">${esc(method.title)}</span>`;

    const phasesHtml = method.phases.map((phase) => {
      const whyHeader = state.learningMode && phase.why
        ? `<div class="why-box">${icon('lightbulb', 'icon-sm')}<div><strong>Why this works:</strong> ${esc(phase.why)}</div></div>`
        : '';

      if (phase.type === 'division') {
        const rowsHtml = phase.steps.map((s) => {
          cursor++;
          const isHidden = interactive && cursor > limit;
          const isActive = interactive && cursor === limit && limit < total;
          const remLabel = phase.base === 16 && s.remainder >= 10
            ? `${s.remainder} → ${s.digit}`
            : String(s.remainder);
          const cls = `step-row ${isHidden ? 'step-hidden' : ''} ${isActive ? 'step-active' : ''}`;
          const whyRow = state.learningMode && !isHidden
            ? `<tr class="step-why-row"><td colspan="4">${icon('lightbulb', 'icon-sm')} ${esc(s.why)}</td></tr>`
            : '';
          return `
            <tr class="${cls}">
              <td class="mono" style="color:var(--text-muted);font-weight:700;">${s.index}</td>
              <td class="mono"><strong>${esc(s.dividend)}</strong> ÷ ${s.divisor}</td>
              <td class="mono">${esc(s.quotient)}</td>
              <td><span class="rem-badge">${esc(remLabel)}</span></td>
            </tr>
            ${whyRow}
          `;
        }).join('');

        // Remainder tiles read bottom-to-top
        const revealedDigits = interactive
          ? phase.steps.filter((_, i) => (cursor - phase.steps.length + i + 1) <= limit).slice().reverse()
          : phase.steps.slice().reverse();

        const tiles = revealedDigits.length > 0
          ? revealedDigits.map((s) => `<span class="digit-tile">${esc(s.digit)}</span>`).join('')
          : `<span style="color:var(--text-muted);font-size:0.86rem;">Press <strong>Play</strong> or <strong>Next Step</strong> to collect remainders…</span>`;

        return `
          <div class="phase-block">
            <div class="phase-head">
              <h4 class="phase-title">${esc(phase.title)}</h4>
              <span class="base-pill base-${NC.getBaseMeta(phase.base).color}">Divide by ${phase.base}</span>
            </div>
            <p style="margin:0 0 12px;color:var(--text-2);font-size:0.9rem;">
              Divide <strong>${esc(phase.dividend)}</strong> by <strong>${phase.base}</strong> repeatedly and record each remainder until the quotient reaches <strong>0</strong>.
            </p>
            <div class="table-wrap">
              <table class="math-table">
                <thead>
                  <tr>
                    <th style="width:64px;">Step</th>
                    <th>Division</th>
                    <th>Quotient</th>
                    <th>Remainder</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
            <div class="remainder-strip">
              <div class="remainder-strip-label">
                ${icon('arrowUp', 'icon-sm')}
                <span>Read remainders from bottom to top:</span>
              </div>
              <div class="digit-tiles">${tiles}</div>
            </div>
            ${whyHeader}
          </div>
        `;
      }

      if (phase.type === 'multiplication') {
        const startCursor = cursor;
        const eqTerms = phase.steps.map((s, idx) => {
          const stepNum = startCursor + idx + 1;
          const active = interactive && stepNum === limit && limit < total;
          return `<span class="eq-term ${active ? 'active' : ''}">${s.digitVal}(${s.base}<sup>${s.power}</sup>)</span>`;
        }).join(' + ');

        const eqSums = phase.steps.map((s, idx) => {
          const stepNum = startCursor + idx + 1;
          const hidden = interactive && stepNum > limit;
          return `<span style="opacity:${hidden ? 0.2 : 1};">${esc(s.product)}</span>`;
        }).join(' + ');

        const rowsHtml = phase.steps.map((s) => {
          cursor++;
          const isHidden = interactive && cursor > limit;
          const isActive = interactive && cursor === limit && limit < total;
          const digitShow = phase.base === 16 && s.digitVal >= 10
            ? `${s.symbol} <span style="color:var(--text-muted);font-size:0.8em;">(=${s.digitVal})</span>`
            : s.symbol;
          const whyRow = state.learningMode && !isHidden
            ? `<tr class="step-why-row"><td colspan="5">${icon('lightbulb', 'icon-sm')} ${esc(s.why)}</td></tr>`
            : '';
          return `
            <tr class="step-row ${isHidden ? 'step-hidden' : ''} ${isActive ? 'step-active' : ''}">
              <td class="mono" style="font-weight:800;color:var(--primary);">${digitShow}</td>
              <td class="mono">${s.base}<sup>${s.power}</sup> <span style="color:var(--text-muted);font-size:0.82em;">(${esc(s.weight)})</span></td>
              <td class="mono">${s.digitVal} × ${esc(s.weight)}</td>
              <td class="mono" style="font-weight:800;color:var(--success);">${esc(s.product)}</td>
              <td class="mono" style="color:var(--text-muted);">${esc(s.runningTotal)}</td>
            </tr>
            ${whyRow}
          `;
        }).join('');

        return `
          <div class="phase-block">
            <div class="phase-head">
              <h4 class="phase-title">${esc(phase.title)}</h4>
              <span class="base-pill base-${NC.getBaseMeta(phase.base).color}">Powers of ${phase.base}</span>
            </div>
            <div class="equation-box">
              <div class="eq-line"><strong>(${esc(phase.magnitude)})<sub>${phase.base}</sub></strong></div>
              <div class="eq-line">= ${eqTerms}</div>
              <div class="eq-line">= ${eqSums}</div>
              <div class="eq-line eq-final">= ${esc(phase.total)}<sub>10</sub></div>
            </div>
            <div class="table-wrap">
              <table class="math-table">
                <thead>
                  <tr>
                    <th>Digit</th>
                    <th>Place Weight</th>
                    <th>Multiplication</th>
                    <th>Term Value</th>
                    <th>Running Sum</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>
            </div>
            ${whyHeader}
          </div>
        `;
      }

      if (phase.type === 'bin-to-group') {
        const cardsHtml = phase.groups.map((g) => {
          cursor++;
          const isHidden = interactive && cursor > limit;
          const isActive = interactive && cursor === limit && limit < total;
          return `
            <div class="group-card ${isHidden ? 'step-hidden' : ''} ${isActive ? 'step-active' : ''}">
              <div class="group-bits">${esc(g.bits)}</div>
              <div class="group-arrow">${icon('arrowDown', 'icon-sm')}</div>
              <div class="group-digit">${esc(g.digit)}</div>
              <div class="group-sub">dec ${g.value}</div>
            </div>
          `;
        }).join('');

        return `
          <div class="phase-block">
            <div class="phase-head">
              <h4 class="phase-title">${esc(phase.title)}</h4>
              <span class="base-pill base-${NC.getBaseMeta(phase.targetBase).color}">${phase.groupSize}-bit groups</span>
            </div>
            <p style="margin:0 0 8px;color:var(--text-2);font-size:0.9rem;">
              Split binary bits into groups of <strong>${phase.groupSize}</strong> from right to left.
              ${phase.padCount > 0 ? `Pad the left with <strong>${phase.padCount} zero${phase.padCount > 1 ? 's' : ''}</strong>: <code class="mono">${esc(phase.padded)}</code>.` : 'No zero-padding needed.'}
            </p>
            <div class="group-grid">${cardsHtml}</div>
            <div class="final-banner">
              <span style="font-weight:700;color:var(--text-2);">Combined ${esc(NC.getBaseMeta(phase.targetBase).name)} Digits:</span>
              <span class="final-banner-val">${esc(phase.result)}<sub>${phase.targetBase}</sub></span>
            </div>
            ${whyHeader}
          </div>
        `;
      }

      if (phase.type === 'group-to-bin') {
        const cardsHtml = phase.groups.map((g) => {
          cursor++;
          const isHidden = interactive && cursor > limit;
          const isActive = interactive && cursor === limit && limit < total;
          return `
            <div class="group-card ${isHidden ? 'step-hidden' : ''} ${isActive ? 'step-active' : ''}">
              <div class="group-digit">${esc(g.digit)}</div>
              <div class="group-sub">dec ${g.value}</div>
              <div class="group-arrow">${icon('arrowDown', 'icon-sm')}</div>
              <div class="group-bits">${esc(g.bits)}</div>
            </div>
          `;
        }).join('');

        return `
          <div class="phase-block">
            <div class="phase-head">
              <h4 class="phase-title">${esc(phase.title)}</h4>
              <span class="base-pill base-bin">${phase.groupSize}-bit expansion</span>
            </div>
            <p style="margin:0 0 8px;color:var(--text-2);font-size:0.9rem;">
              Convert each <strong>${esc(NC.getBaseMeta(phase.sourceBase).name)}</strong> digit independently into its exact <strong>${phase.groupSize}-bit</strong> binary group.
            </p>
            <div class="group-grid">${cardsHtml}</div>
            <div class="final-banner">
              <span style="font-weight:700;color:var(--text-2);">Combined Binary (leading zeros trimmed):</span>
              <span class="final-banner-val">${esc(phase.result)}<sub>2</sub></span>
            </div>
            ${whyHeader}
          </div>
        `;
      }

      cursor++;
      return `
        <div class="phase-block">
          <h4 class="phase-title">${esc(phase.title)}</h4>
          <p style="margin:8px 0 0;color:var(--text-2);">${esc(phase.text)}</p>
          ${whyHeader}
        </div>
      `;
    }).join('');

    const animControlsHtml = interactive ? `
      <div class="anim-bar no-print">
        <div class="anim-controls">
          <button type="button" class="btn btn-primary btn-sm" data-anim="toggle">
            ${icon(state.animPlaying ? 'pause' : 'play', 'icon-sm')}
            <span>${state.animPlaying ? 'Pause' : (limit >= total ? 'Replay' : 'Animate Steps')}</span>
          </button>
          <button type="button" class="btn btn-secondary btn-sm" data-anim="prev" title="Previous step" ${limit <= 0 ? 'disabled' : ''}>
            ${icon('skipBack', 'icon-sm')}
          </button>
          <button type="button" class="btn btn-secondary btn-sm" data-anim="next" title="Next step" ${limit >= total ? 'disabled' : ''}>
            ${icon('skipForward', 'icon-sm')}
          </button>
          <button type="button" class="btn btn-ghost btn-sm" data-anim="reset" title="Reset animation">
            ${icon('rotateCcw', 'icon-sm')}
          </button>
          <button type="button" class="btn btn-ghost btn-sm" data-anim="all">Show All</button>
          <select class="speed-select" data-anim-speed aria-label="Animation speed">
            <option value="1400" ${state.animSpeedMs === 1400 ? 'selected' : ''}>Slow</option>
            <option value="850" ${state.animSpeedMs === 850 ? 'selected' : ''}>Normal</option>
            <option value="420" ${state.animSpeedMs === 420 ? 'selected' : ''}>Fast</option>
          </select>
        </div>
        <div class="anim-status">
          <span>Step ${limit} / ${total}</span>
          <span class="anim-progress"><span class="anim-progress-fill" style="width:${pct}%"></span></span>
        </div>
      </div>
    ` : '';

    return `
      <div class="card steps-card">
        <div class="steps-toolbar">
          <div>
            <h3 style="margin:0 0 4px;font-size:1.2rem;">Step-by-Step Solution</h3>
            <p style="margin:0;color:var(--text-muted);font-size:0.88rem;">${esc(method.summary)}</p>
          </div>
          <button type="button" class="toggle-pill no-print ${state.learningMode ? 'active' : ''}" data-toggle-learning>
            ${icon('lightbulb', 'icon-sm')}
            <span>Learning Mode: ${state.learningMode ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        <div style="margin-bottom:14px;">${tabsHtml}</div>

        ${animControlsHtml}

        ${phasesHtml}

        <div class="final-banner">
          <div>
            <div style="font-size:0.74rem;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:var(--success);">Final Answer • ${esc(conv.toMeta.label)}</div>
            <div class="final-banner-val">${esc(conv.result)}<sub>${conv.toBase}</sub></div>
          </div>
          <button type="button" class="btn btn-secondary btn-sm no-print" data-copy-final="${esc(conv.result)}">
            ${icon('copy', 'icon-sm')}<span>Copy</span>
          </button>
        </div>
      </div>
    `;
  }

  function renderStepsInto(containerId, conv, interactive) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (!conv || !conv.valid) {
      el.innerHTML = '';
      return;
    }

    const method = conv.methods[state.methodIndex] || conv.methods[0];
    state.animTotalSteps = countMethodSteps(method);
    el.innerHTML = renderStepsHtml(conv, state.methodIndex, state.animVisibleStep, interactive);

    // Wire method tabs
    el.querySelectorAll('[data-method-idx]').forEach((tab) => {
      tab.addEventListener('click', () => {
        stopAnimation();
        state.methodIndex = Number(tab.getAttribute('data-method-idx'));
        const nextMethod = conv.methods[state.methodIndex] || conv.methods[0];
        state.animTotalSteps = countMethodSteps(nextMethod);
        state.animVisibleStep = state.animTotalSteps;
        refreshActiveStepsView();
      });
    });

    // Wire learning mode toggle
    el.querySelectorAll('[data-toggle-learning]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.learningMode = !state.learningMode;
        storage.setLearningMode(state.learningMode);
        refreshActiveStepsView();
        showToast(`Learning Mode ${state.learningMode ? 'enabled' : 'disabled'}`);
      });
    });

    // Wire animation controls
    el.querySelectorAll('[data-anim]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const action = btn.getAttribute('data-anim');
        if (action === 'toggle') {
          if (state.animPlaying) {
            stopAnimation();
            refreshActiveStepsView();
          } else {
            startAnimation();
          }
        } else if (action === 'next') {
          stopAnimation();
          state.animVisibleStep = Math.min(state.animTotalSteps, state.animVisibleStep + 1);
          refreshActiveStepsView();
        } else if (action === 'prev') {
          stopAnimation();
          state.animVisibleStep = Math.max(0, state.animVisibleStep - 1);
          refreshActiveStepsView();
        } else if (action === 'reset') {
          stopAnimation();
          state.animVisibleStep = 0;
          refreshActiveStepsView();
        } else if (action === 'all') {
          stopAnimation();
          state.animVisibleStep = state.animTotalSteps;
          refreshActiveStepsView();
        }
      });
    });

    const speedSel = el.querySelector('[data-anim-speed]');
    if (speedSel) {
      speedSel.addEventListener('change', () => {
        state.animSpeedMs = Number(speedSel.value) || 850;
        if (state.animPlaying) startAnimation();
      });
    }

    el.querySelectorAll('[data-copy-final]').forEach((btn) => {
      btn.addEventListener('click', () => copyText(btn.getAttribute('data-copy-final'), 'final answer'));
    });
  }

  // ---------- Core Perform Conversion ----------
  function performConversion(saveToHistory) {
    stopAnimation();
    NC.speech.stop();

    const raw = document.getElementById('numberInput').value;
    const fromBase = Number(document.getElementById('fromBaseSelect').value);
    const toBase = Number(document.getElementById('toBaseSelect').value);

    const conv = NC.convert(raw, fromBase, toBase);
    if (!conv.valid) {
      showInputError(conv.error);
      state.currentConversion = null;
      document.getElementById('homeResultArea').innerHTML = '';
      document.getElementById('homeStepsArea').innerHTML = '';
      return false;
    }

    showInputError(null);
    state.currentConversion = conv;
    state.methodIndex = 0;
    state.animTotalSteps = countMethodSteps(conv.methods[0]);
    state.animVisibleStep = state.animTotalSteps; // Show all steps initially

    if (saveToHistory) {
      storage.addHistoryItem(conv);
      updateHistoryBadge();
    }

    renderResultCard(conv);
    renderStepsInto('homeStepsArea', conv, true);
    if (state.page === 'steps') renderDedicatedStepsPage();
    return true;
  }

  function clearConverter() {
    stopAnimation();
    NC.speech.stop();
    const input = document.getElementById('numberInput');
    input.value = '';
    input.focus();
    showInputError(null);
    state.currentConversion = null;
    document.getElementById('homeResultArea').innerHTML = '';
    document.getElementById('homeStepsArea').innerHTML = '';
  }

  function loadIntoConverter(inputVal, fromBase, toBase, goHome) {
    document.getElementById('numberInput').value = inputVal;
    document.getElementById('fromBaseSelect').value = String(fromBase);
    document.getElementById('toBaseSelect').value = String(toBase);
    updateAllowedHint();
    performConversion(true);
    if (goHome) navigateTo('home');
  }

  // ---------- Dedicated Step-by-Step Page ----------
  function renderDedicatedStepsPage() {
    const grid = document.getElementById('allPairsGrid');
    if (grid) {
      const activeFrom = state.currentConversion ? state.currentConversion.fromBase : null;
      const activeTo = state.currentConversion ? state.currentConversion.toBase : null;

      grid.innerHTML = data.ALL_PAIRS.map((p) => {
        const fm = NC.getBaseMeta(p.from);
        const tm = NC.getBaseMeta(p.to);
        const isActive = p.from === activeFrom && p.to === activeTo;
        return `
          <button type="button" class="pair-chip ${isActive ? 'active' : ''}" data-pair-from="${p.from}" data-pair-to="${p.to}" data-pair-sample="${esc(p.sample)}">
            <span>${fm.short} → ${tm.short}</span>
            <span class="mono" style="font-size:0.74rem;opacity:0.75;">${esc(p.sample)}</span>
          </button>
        `;
      }).join('');

      grid.querySelectorAll('[data-pair-from]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const from = Number(btn.getAttribute('data-pair-from'));
          const to = Number(btn.getAttribute('data-pair-to'));
          const sample = btn.getAttribute('data-pair-sample');
          loadIntoConverter(sample, from, to, false);
          renderDedicatedStepsPage();
        });
      });
    }

    if (!state.currentConversion) {
      loadIntoConverter('25', 10, 2, false);
    }
    renderStepsInto('dedicatedStepsArea', state.currentConversion, true);
  }

  // ---------- Learn Page ----------
  function renderLearnPage() {
    const grid = document.getElementById('learnCardsGrid');
    if (grid) {
      grid.innerHTML = data.SYSTEMS_INFO.map((sys) => `
        <div class="card learn-card">
          <div class="learn-card-head">
            <div style="display:flex;align-items:center;gap:12px;">
              <div class="learn-base-circle base-${sys.color}">${sys.base}</div>
              <div>
                <h3 style="margin:0;font-size:1.15rem;">${esc(sys.name)} System</h3>
                <span style="font-size:0.8rem;color:var(--text-muted);">${esc(sys.radixName)} • Allowed: <strong class="mono">${esc(sys.digits)}</strong></span>
              </div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-learn-try="${esc(sys.sampleInput)}" data-learn-base="${sys.base}">
              Try ${esc(sys.sampleInput)} →
            </button>
          </div>
          <p style="margin:0;font-size:0.9rem;color:var(--text-2);">${esc(sys.description)}</p>
          <div>
            <div class="field-label" style="margin-bottom:6px;">Place Weights</div>
            <div class="weight-pills">${sys.weights.map((w) => `<span class="weight-pill">${esc(w)}</span>`).join('')}</div>
          </div>
          <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:10px;padding:10px 12px;font-size:0.85rem;">
            <strong>Example:</strong> <code class="mono">(${esc(sys.sampleInput)})<sub>${sys.base}</sub></code> = <span class="mono">${esc(sys.sampleBreakdown)}</span>
          </div>
          <div>
            <div class="field-label" style="margin-bottom:4px;">Common Uses</div>
            <ul class="learn-uses">${sys.uses.map((u) => `<li>${esc(u)}</li>`).join('')}</ul>
          </div>
        </div>
      `).join('');

      grid.querySelectorAll('[data-learn-try]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.getAttribute('data-learn-try');
          const base = Number(btn.getAttribute('data-learn-base'));
          const target = base === 10 ? 2 : 10;
          loadIntoConverter(val, base, target, true);
        });
      });
    }

    const tbody = document.getElementById('refTableBody');
    if (tbody) {
      tbody.innerHTML = data.REF_TABLE_0_15.map((r) => `
        <tr class="clickable-row" data-ref-dec="${r.dec}" title="Click to load ${r.dec} in converter">
          <td class="mono" style="font-weight:800;color:var(--dec);">${r.dec}</td>
          <td class="mono" style="font-weight:700;color:var(--bin);">${r.bin}</td>
          <td class="mono" style="font-weight:700;color:var(--oct);">${r.oct}</td>
          <td class="mono" style="font-weight:800;color:var(--hex);">${r.hex}</td>
        </tr>
      `).join('');

      tbody.querySelectorAll('[data-ref-dec]').forEach((row) => {
        row.addEventListener('click', () => {
          loadIntoConverter(row.getAttribute('data-ref-dec'), 10, 2, true);
        });
      });
    }
  }

  // ---------- Practice Quiz Page ----------
  function renderQuizStats() {
    const stats = storage.getQuizStats();
    const acc = stats.answered > 0 ? Math.round((stats.correct / stats.answered) * 100) : 0;
    const grid = document.getElementById('quizStatsGrid');
    if (grid) {
      grid.innerHTML = `
        <div class="stat-card">
          <span class="stat-label">Answered</span>
          <span class="stat-val">${stats.answered}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Correct</span>
          <span class="stat-val" style="color:var(--success);">${stats.correct}</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Accuracy</span>
          <span class="stat-val" style="color:var(--primary);">${acc}%</span>
        </div>
        <div class="stat-card">
          <span class="stat-label">Streak / Best</span>
          <span class="stat-val" style="color:var(--warning);display:flex;align-items:center;gap:6px;">
            ${icon('flame', 'icon-lg')}<span>${stats.streak}</span><span style="font-size:1rem;color:var(--text-muted);font-weight:700;">/ ${stats.bestStreak}</span>
          </span>
        </div>
      `;
    }

    const recentCard = document.getElementById('quizRecentCard');
    const recentList = document.getElementById('quizRecentList');
    if (recentCard && recentList) {
      if (stats.recent.length === 0) {
        recentCard.style.display = 'none';
      } else {
        recentCard.style.display = 'block';
        recentList.innerHTML = stats.recent.slice(0, 6).map((item) => {
          const fm = NC.getBaseMeta(item.fromBase);
          const tm = NC.getBaseMeta(item.toBase);
          return `
            <div class="history-item" style="padding:10px 14px;">
              <div>
                <div class="history-expr">(${esc(item.input)})<sub>${item.fromBase}</sub> → <span style="color:${item.correct ? 'var(--success)' : 'var(--danger)'}">${esc(item.userAnswer)}</span> ${!item.correct ? `<span style="color:var(--text-muted);font-weight:600;font-size:0.85em;">(ans: ${esc(item.correctAnswer)})</span>` : ''}</div>
                <div class="history-meta">
                  <span class="base-pill base-${fm.color}">${fm.short}</span>
                  <span>→</span>
                  <span class="base-pill base-${tm.color}">${tm.short}</span>
                  <span>${formatTimeAgo(item.timestamp)}</span>
                </div>
              </div>
              <span class="base-pill" style="background:${item.correct ? 'var(--success-soft)' : 'var(--danger-soft)'};color:${item.correct ? 'var(--success)' : 'var(--danger)'};">
                ${icon(item.correct ? 'check' : 'x', 'icon-sm')} ${item.correct ? 'Correct' : 'Incorrect'}
              </span>
            </div>
          `;
        }).join('');
      }
    }
  }

  function newQuizQuestion() {
    const pair = document.getElementById('quizPairSelect').value;
    const difficulty = document.getElementById('quizDifficultySelect').value;
    state.quizQuestion = data.generateQuizQuestion({ pair, difficulty });
    state.quizAnswered = false;
    state.quizLastResult = null;
    renderQuizArena();
  }

  function renderQuizArena() {
    const arena = document.getElementById('quizArena');
    if (!arena) return;
    const q = state.quizQuestion;
    if (!q) {
      newQuizQuestion();
      return;
    }

    let feedbackHtml = '';
    if (state.quizAnswered && state.quizLastResult) {
      const r = state.quizLastResult;
      const solution = NC.convert(q.input, q.fromBase, q.toBase);
      feedbackHtml = `
        <div class="quiz-feedback ${r.correct ? 'correct' : 'wrong'}">
          <div style="display:flex;align-items:center;gap:8px;font-size:1.05rem;">
            ${icon(r.correct ? 'checkCircle' : 'xCircle')}
            <span>${r.correct ? 'Awesome! That is correct!' : `Not quite. The correct answer is ${esc(q.expected)}.`}</span>
          </div>
          ${!r.correct ? `<div style="margin-top:6px;font-size:0.88rem;opacity:0.9;">You entered <code class="mono">${esc(r.userAnswer)}</code>. Decimal value is <strong>${esc(q.decimalValue)}</strong>.</div>` : ''}
          <div style="margin-top:12px;">
            <button type="button" class="btn btn-primary btn-sm" id="quizNextBtn">
              <span>Next Question</span>${icon('arrowRight', 'icon-sm')}
            </button>
          </div>
        </div>
        <div id="quizSolutionSteps">${renderStepsHtml(solution, 0, 999, false)}</div>
      `;
    }

    arena.innerHTML = `
      <div class="quiz-prompt-box">
        <div style="display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;">
          <span class="base-pill base-${q.fromMeta.color}">${esc(q.fromMeta.label)}</span>
          ${icon('arrowRight', 'icon-sm')}
          <span class="base-pill base-${q.toMeta.color}">${esc(q.toMeta.label)}</span>
        </div>
        <div class="quiz-number">${esc(q.input)}<sub style="font-size:0.4em;color:var(--primary);margin-left:3px;">${q.fromBase}</sub></div>
        <div style="font-size:0.9rem;color:var(--text-muted);">Convert this number to <strong>${esc(q.toMeta.label)}</strong> (digits allowed: <code class="mono">${esc(q.toMeta.allowedText)}</code>)</div>
      </div>

      <form id="quizForm" novalidate>
        <div class="quiz-answer-row">
          <input
            type="text"
            id="quizAnswerInput"
            class="number-input"
            style="font-size:1.35rem;padding:12px 16px;"
            placeholder="Type your ${esc(q.toMeta.name.toLowerCase())} answer..."
            autocomplete="off"
            spellcheck="false"
            ${state.quizAnswered ? 'disabled' : ''}
          />
          <button type="submit" class="btn btn-primary btn-lg" ${state.quizAnswered ? 'disabled' : ''}>
            ${icon('check', 'icon-sm')}<span>Check Answer</span>
          </button>
        </div>
        <div id="quizInputError" class="error-banner" role="alert">
          ${icon('alertCircle')}
          <span id="quizInputErrorText"></span>
        </div>
      </form>
      ${feedbackHtml}
    `;

    const nextBtn = document.getElementById('quizNextBtn');
    if (nextBtn) nextBtn.addEventListener('click', newQuizQuestion);

    const form = document.getElementById('quizForm');
    if (form && !state.quizAnswered) {
      const inp = document.getElementById('quizAnswerInput');
      inp.focus();
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const check = NC.validateInput(inp.value, q.toBase);
        const errBox = document.getElementById('quizInputError');
        const errText = document.getElementById('quizInputErrorText');
        if (!check.valid) {
          errText.textContent = check.error;
          errBox.classList.add('show');
          inp.classList.add('invalid');
          return;
        }
        errBox.classList.remove('show');
        inp.classList.remove('invalid');

        const normalizedUser = (check.isNegative ? '-' : '') + check.magnitude;
        const isCorrect = normalizedUser === q.expected;

        state.quizAnswered = true;
        state.quizLastResult = { correct: isCorrect, userAnswer: normalizedUser };

        storage.recordQuizAttempt({
          input: q.input,
          fromBase: q.fromBase,
          toBase: q.toBase,
          userAnswer: normalizedUser,
          correctAnswer: q.expected,
          correct: isCorrect
        });

        renderQuizStats();
        renderQuizArena();
      });
    }
  }

  function renderQuizPage() {
    renderQuizStats();
    if (!state.quizQuestion) newQuizQuestion();
    else renderQuizArena();
  }

  // ---------- History Page ----------
  function renderHistoryPage() {
    const container = document.getElementById('historyListContainer');
    if (!container) return;

    const all = storage.getHistory();
    const q = state.historyQuery.trim().toLowerCase();
    const filtered = all.filter((item) => {
      if (state.historyFrom !== 'all' && String(item.fromBase) !== state.historyFrom) return false;
      if (state.historyTo !== 'all' && String(item.toBase) !== state.historyTo) return false;
      if (q && !item.input.toLowerCase().includes(q) && !item.result.toLowerCase().includes(q)) return false;
      return true;
    });

    updateHistoryBadge();

    if (all.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">${icon('history', 'icon-lg')}</div>
          <h3 style="margin:0 0 6px;color:var(--text);">No conversions saved yet</h3>
          <p style="margin:0 0 16px;">Every conversion you run is automatically stored here in LocalStorage.</p>
          <button type="button" class="btn btn-primary btn-sm" id="historyStartBtn">Start Converting →</button>
        </div>
      `;
      document.getElementById('historyStartBtn').addEventListener('click', () => navigateTo('home'));
      return;
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <p style="margin:0;">No history items match your current search or filter.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="history-list">
        ${filtered.map((item) => {
          const fm = NC.getBaseMeta(item.fromBase);
          const tm = NC.getBaseMeta(item.toBase);
          return `
            <div class="history-item">
              <div style="min-width:0;flex:1;">
                <div class="history-expr">(${esc(item.input)})<sub>${item.fromBase}</sub> = <span style="color:var(--primary);">(${esc(item.result)})<sub>${item.toBase}</sub></span></div>
                <div class="history-meta">
                  <span class="base-pill base-${fm.color}">${fm.name}</span>
                  <span>→</span>
                  <span class="base-pill base-${tm.color}">${tm.name}</span>
                  <span>•</span>
                  <span>${formatTimeAgo(item.timestamp)}</span>
                </div>
              </div>
              <div class="history-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-hist-load="${esc(item.id)}" title="Open with steps">
                  ${icon('externalLink', 'icon-sm')}<span>Open</span>
                </button>
                <button type="button" class="icon-btn" style="width:34px;height:34px;" data-hist-copy="${esc(item.result)}" title="Copy result">
                  ${icon('copy', 'icon-sm')}
                </button>
                <button type="button" class="icon-btn" style="width:34px;height:34px;color:var(--danger);" data-hist-del="${esc(item.id)}" title="Delete item">
                  ${icon('trash', 'icon-sm')}
                </button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    container.querySelectorAll('[data-hist-load]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = all.find((x) => x.id === btn.getAttribute('data-hist-load'));
        if (item) loadIntoConverter(item.input, item.fromBase, item.toBase, true);
      });
    });

    container.querySelectorAll('[data-hist-copy]').forEach((btn) => {
      btn.addEventListener('click', () => copyText(btn.getAttribute('data-hist-copy'), 'result'));
    });

    container.querySelectorAll('[data-hist-del]').forEach((btn) => {
      btn.addEventListener('click', () => {
        storage.removeHistoryItem(btn.getAttribute('data-hist-del'));
        renderHistoryPage();
        showToast('Removed from history');
      });
    });
  }

  function exportHistoryCsv() {
    const list = storage.getHistory();
    if (!list.length) {
      showToast('No history to export.', 'error');
      return;
    }
    const rows = [['Timestamp', 'Input', 'From Base', 'Result', 'To Base', 'Decimal Value']];
    list.forEach((it) => {
      rows.push([
        new Date(it.timestamp).toISOString(),
        it.input,
        it.fromBase,
        it.result,
        it.toBase,
        it.decimalValue
      ]);
    });
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'numconvert-history.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('History exported as CSV!');
  }

  // ---------- About Test Matrix ----------
  function renderAboutTestMatrix() {
    const tbody = document.getElementById('aboutTestMatrix');
    if (!tbody) return;
    tbody.innerHTML = data.REQUIRED_TESTS.map((t) => {
      const res = NC.convert(t.input, t.fromBase, t.toBase);
      const pass = res.valid && res.result === t.expected;
      return `
        <tr>
          <td><strong>${esc(t.label)}</strong></td>
          <td class="mono">${esc(t.input)}</td>
          <td class="mono">${esc(t.expected)}</td>
          <td class="mono" style="font-weight:800;color:${pass ? 'var(--success)' : 'var(--danger)'};">${esc(res.valid ? res.result : 'ERR')}</td>
          <td><span class="base-pill" style="background:${pass ? 'var(--success-soft)' : 'var(--danger-soft)'};color:${pass ? 'var(--success)' : 'var(--danger)'};">${pass ? 'PASS' : 'FAIL'}</span></td>
          <td class="no-print"><button type="button" class="btn btn-secondary btn-sm" data-run-test-in="${esc(t.input)}" data-run-test-from="${t.fromBase}" data-run-test-to="${t.toBase}">Load →</button></td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-run-test-in]').forEach((btn) => {
      btn.addEventListener('click', () => {
        loadIntoConverter(
          btn.getAttribute('data-run-test-in'),
          Number(btn.getAttribute('data-run-test-from')),
          Number(btn.getAttribute('data-run-test-to')),
          true
        );
      });
    });
  }

  // ---------- Quick Examples ----------
  function renderQuickExamples() {
    const wrap = document.getElementById('quickExamples');
    if (!wrap) return;
    const html = data.QUICK_EXAMPLES.map((ex) => `
      <button type="button" class="chip" data-ex-in="${esc(ex.input)}" data-ex-from="${ex.fromBase}" data-ex-to="${ex.toBase}">
        ${esc(ex.label)}
      </button>
    `).join('');
    wrap.insertAdjacentHTML('beforeend', html);
    wrap.querySelectorAll('.chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        loadIntoConverter(
          btn.getAttribute('data-ex-in'),
          Number(btn.getAttribute('data-ex-from')),
          Number(btn.getAttribute('data-ex-to')),
          false
        );
      });
    });
  }

  // ---------- Initialize App ----------
  function init() {
    hydrateIcons(document);
    applyTheme(state.theme);
    renderQuickExamples();
    renderLearnPage();
    renderAboutTestMatrix();
    updateHistoryBadge();

    // Navigation clicks
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => navigateTo(btn.getAttribute('data-nav')));
    });

    // Theme toggle
    document.getElementById('themeToggle').addEventListener('click', () => {
      applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    });

    // Converter form events
    document.getElementById('converterForm').addEventListener('submit', (e) => {
      e.preventDefault();
      performConversion(true);
    });

    document.getElementById('fromBaseSelect').addEventListener('change', () => {
      updateAllowedHint();
      const val = document.getElementById('numberInput').value.trim();
      if (val) performConversion(false);
    });

    document.getElementById('toBaseSelect').addEventListener('change', () => {
      const val = document.getElementById('numberInput').value.trim();
      if (val) performConversion(true);
    });

    document.getElementById('swapBtn').addEventListener('click', () => {
      const fromEl = document.getElementById('fromBaseSelect');
      const toEl = document.getElementById('toBaseSelect');
      const tmp = fromEl.value;
      fromEl.value = toEl.value;
      toEl.value = tmp;
      // Swap result into input if valid
      if (state.currentConversion && state.currentConversion.valid) {
        document.getElementById('numberInput').value = state.currentConversion.result;
      }
      updateAllowedHint();
      if (document.getElementById('numberInput').value.trim()) {
        performConversion(true);
      }
    });

    document.getElementById('clearBtn').addEventListener('click', clearConverter);
    document.getElementById('clearXBtn').addEventListener('click', clearConverter);

    // Clear inline error as user types
    document.getElementById('numberInput').addEventListener('input', () => {
      const raw = document.getElementById('numberInput').value;
      if (!raw.trim()) {
        showInputError(null);
        return;
      }
      const fromBase = Number(document.getElementById('fromBaseSelect').value);
      const v = NC.validateInput(raw, fromBase);
      if (v.valid) showInputError(null);
      else showInputError(v.error);
    });

    // Steps page back button
    document.getElementById('stepsToHomeBtn').addEventListener('click', () => navigateTo('home'));

    // Quiz events
    document.getElementById('quizPairSelect').addEventListener('change', newQuizQuestion);
    document.getElementById('quizDifficultySelect').addEventListener('change', newQuizQuestion);
    document.getElementById('newQuestionBtn').addEventListener('click', newQuizQuestion);
    document.getElementById('resetQuizStatsBtn').addEventListener('click', () => {
      storage.resetQuizStats();
      renderQuizStats();
      showToast('Quiz stats reset');
    });

    // History events
    document.getElementById('historySearch').addEventListener('input', (e) => {
      state.historyQuery = e.target.value;
      renderHistoryPage();
    });
    document.getElementById('historyFilterFrom').addEventListener('change', (e) => {
      state.historyFrom = e.target.value;
      renderHistoryPage();
    });
    document.getElementById('historyFilterTo').addEventListener('change', (e) => {
      state.historyTo = e.target.value;
      renderHistoryPage();
    });
    document.getElementById('exportHistoryCsvBtn').addEventListener('click', exportHistoryCsv);

    const clearHistBtn = document.getElementById('clearHistoryBtn');
    clearHistBtn.addEventListener('click', () => {
      if (!storage.getHistory().length) return;
      if (!state.confirmClearHistory) {
        state.confirmClearHistory = true;
        clearHistBtn.innerHTML = `${icon('alertCircle', 'icon-sm')}<span>Click again to confirm</span>`;
        setTimeout(() => {
          state.confirmClearHistory = false;
          clearHistBtn.innerHTML = `${icon('trash', 'icon-sm')}<span>Clear All</span>`;
        }, 3500);
        return;
      }
      state.confirmClearHistory = false;
      clearHistBtn.innerHTML = `${icon('trash', 'icon-sm')}<span>Clear All</span>`;
      storage.clearHistory();
      renderHistoryPage();
      showToast('History cleared');
    });

    // Initial default calculation: 25 (Decimal) -> Binary (11001)
    updateAllowedHint();
    performConversion(false);

    // Handle URL hash
    const initialHash = (window.location.hash || '').replace('#', '').toLowerCase();
    if (PAGES.includes(initialHash)) {
      navigateTo(initialHash, false);
    }

    window.addEventListener('hashchange', () => {
      const h = (window.location.hash || '').replace('#', '').toLowerCase();
      if (PAGES.includes(h) && h !== state.page) navigateTo(h, false);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
