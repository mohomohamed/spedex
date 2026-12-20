(() => {
  const clamp = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));
  const prog = (el, offsetVh = 0) => {
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    const span = Math.max(1, r.height - window.innerHeight * (1 - offsetVh));
    return clamp(-r.top / span);
  };

  // Elements
  const topEl = document.getElementById('top');
  const heroEl = document.getElementById('home');
  const heroMapEl = document.getElementById('hero-map');
  const driveEl = document.getElementById('drive');
  const numbersEl = document.getElementById('numbers');
  const sealEl = document.getElementById('seal');
  const svcEl = document.getElementById('services');
  const svcHead = document.getElementById('svcHead');
  const svcList = document.getElementById('svcList');
  const svcItems = Array.from(document.querySelectorAll('.svc-item'));
  const howEl = document.getElementById('how');

  const statIndexEl = document.getElementById('stat-index');
  const statCards = Array.from(document.querySelectorAll('.stat-card'));
  const statBars = Array.from(document.querySelectorAll('.stat-bars span'));

  const howFill = document.getElementById('how-fill');
  const howVan = document.getElementById('how-van');
  const howSteps = Array.from(document.querySelectorAll('.how-step'));

  const themedSections = Array.from(document.querySelectorAll('[data-theme]'));
  let rwpx = '';

  function updateHeaderTheme(sealProg, roadP, dims) {
    const y = window.scrollY;
    topEl.classList.toggle('is-scrolled', y > 24);

    let activeTheme = 'dark';
    for (const sec of themedSections) {
      const r = sec.getBoundingClientRect();
      if (r.top <= 68 && r.bottom > 68) {
        activeTheme = sec.dataset.theme || 'dark';
        break;
      }
    }

    if (activeTheme === 'kraft') {
      activeTheme = sealProg >= 0.54 ? 'brand' : 'dark';
    }
    if (roadP > 0 && dims && window.innerHeight / 2 + (dims.hF + 0.3 - roadP) * dims.ppu < 40) {
      activeTheme = 'light';
    }

    topEl.classList.toggle('is-light', activeTheme === 'light');
    topEl.classList.toggle('is-brand', activeTheme === 'brand');
  }

  // ---------------------------------------------------
  // HERO ARCHIPELAGO DOT-MATRIX MAP + POINTER SPOTLIGHT
  // ---------------------------------------------------
  (() => {
    const svgEl = document.getElementById('hero-map-svg');
    const dotsEl = document.getElementById('mvDots');
    const coastEl = document.getElementById('mvCoast');
    const spotEl = document.getElementById('mvSpot');
    if (!svgEl || !dotsEl) return;

    // 20-atoll Maldives chain (north to south) in 1440x900 viewBox
    const atolls = [
      { cx: 646, cy: 118, rx: 13, ry: 16, hollow: 0.4 },   // Haa Alifu
      { cx: 650, cy: 155, rx: 15, ry: 18, hollow: 0.42 },  // Haa Dhaalu (Kulhudhuffushi)
      { cx: 660, cy: 188, rx: 13, ry: 14, hollow: 0.35 },  // Shaviyani
      { cx: 658, cy: 220, rx: 15, ry: 15, hollow: 0.45 },  // Noonu
      { cx: 632, cy: 248, rx: 13, ry: 16, hollow: 0.4 },   // Raa
      { cx: 628, cy: 280, rx: 15, ry: 13, hollow: 0.42 },  // Baa (Eydhafushi)
      { cx: 678, cy: 268, rx: 13, ry: 13, hollow: 0.35 },  // Lhaviyani (Naifaru)
      { cx: 668, cy: 356, rx: 17, ry: 28, hollow: 0.48 },  // Kaafu / North Male
      { cx: 624, cy: 374, rx: 16, ry: 30, hollow: 0.52 },  // Alifu / Ari hollow ring
      { cx: 666, cy: 400, rx: 13, ry: 15, hollow: 0.38 },  // South Male
      { cx: 672, cy: 432, rx: 12, ry: 13, hollow: 0.35 },  // Vaavu
      { cx: 632, cy: 440, rx: 11, ry: 12, hollow: 0.3 },   // Faafu
      { cx: 666, cy: 464, rx: 12, ry: 13, hollow: 0.35 },  // Meemu
      { cx: 632, cy: 472, rx: 12, ry: 13, hollow: 0.35 },  // Dhaalu
      { cx: 648, cy: 502, rx: 15, ry: 14, hollow: 0.45 },  // Thaa
      { cx: 656, cy: 534, rx: 16, ry: 14, hollow: 0.42 },  // Laamu
      { cx: 648, cy: 585, rx: 24, ry: 30, hollow: 0.54 },  // Huvadhu hollow ring (Thinadhoo)
      { cx: 648, cy: 634, rx: 7,  ry: 8,  hollow: 0 },     // Fuvahmulah
      { cx: 646, cy: 668, rx: 16, ry: 12, hollow: 0.42 },  // Addu southern crescent
    ];

    const sriLanka = [
      [962, 68], [986, 74], [1012, 98], [1030, 134], [1028, 168],
      [1006, 192], [974, 196], [950, 180], [944, 148], [944, 110],
    ];
    const southIndia = [
      [764, 34], [898, 34], [890, 74], [866, 116], [834, 148],
      [812, 142], [790, 106], [772, 68],
    ];

    const inPoly = (px, py, poly) => {
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i];
        const [xj, yj] = poly[j];
        if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
          inside = !inside;
        }
      }
      return inside;
    };

    const inAtoll = (px, py) => {
      for (const a of atolls) {
        const dx = (px - a.cx) / a.rx;
        const dy = (py - a.cy) / a.ry;
        const d2 = dx * dx + dy * dy;
        if (d2 <= 1 && (a.hollow === 0 || d2 >= a.hollow * a.hollow)) return true;
      }
      return false;
    };

    let d = '';
    for (let y = 36; y <= 840; y += 10) {
      for (let x = 590; x <= 1030; x += 10) {
        if (inAtoll(x, y) || inPoly(x, y, sriLanka) || inPoly(x, y, southIndia)) {
          d += `M${x} ${y}h0`;
        }
      }
    }
    dotsEl.setAttribute('d', d);

    if (coastEl) {
      const rings = atolls
        .filter((a) => a.ry >= 18)
        .map((a) => `<ellipse cx="${a.cx}" cy="${a.cy}" rx="${a.rx}" ry="${a.ry}" />`)
        .join('');
      const sl = `<polygon points="${sriLanka.map((p) => p.join(',')).join(' ')}" />`;
      const si = `<polygon points="${southIndia.map((p) => p.join(',')).join(' ')}" />`;
      coastEl.innerHTML = rings + sl + si;
    }

    if (spotEl) {
      window.addEventListener(
        'pointermove',
        (e) => {
          if (window.scrollY > window.innerHeight * 1.1) return;
          const r = svgEl.getBoundingClientRect();
          const scale = Math.max(r.width / 1440, r.height / 900);
          const ox = (r.width - 1440 * scale) * 0.5;
          const oy = (r.height - 900 * scale) * 0.5;
          spotEl.setAttribute('cx', ((e.clientX - r.left - ox) / scale).toFixed(1));
          spotEl.setAttribute('cy', ((e.clientY - r.top - oy) / scale).toFixed(1));
        },
        { passive: true }
      );
      window.addEventListener(
        'pointerleave',
        () => {
          spotEl.setAttribute('cx', '-999');
          spotEl.setAttribute('cy', '-999');
        },
        { passive: true }
      );
    }
  })();

  function onScroll() {
    const y = window.scrollY;
    const vh = window.innerHeight;
    const heroRect = heroEl.getBoundingClientRect();
    const heroToDrive = clamp(-heroRect.top / Math.max(1, vh * 0.85));
    if (heroMapEl) heroMapEl.style.opacity = String(1 - heroToDrive);

    const driveR = driveEl.getBoundingClientRect();
    const driveOpen = clamp((vh * 0.5 - driveR.top) / Math.max(1, driveR.height));
    const truckSpan = Math.max(1, heroRect.height + driveR.height - vh * 0.15);
    const truckProg = clamp(-heroRect.top / truckSpan);

    const numProg = prog(numbersEl);
    const sealR = sealEl.getBoundingClientRect();
    const sealProg = clamp(-sealR.top / Math.max(1, sealR.height - vh));

    const svcR = svcEl ? svcEl.getBoundingClientRect() : null;
    const dims = window.SpedexScene?.dims ? window.SpedexScene.dims() : null;
    let road = null;
    if (svcR && svcHead && svcList && dims) {
      const rw = dims.ppu * (dims.portrait ? 0.95 : 0.75);
      const v = `${rw.toFixed(1)}px`;
      if (v !== rwpx) {
        rwpx = v;
        document.documentElement.style.setProperty('--rwpx', v);
      }
      const svcTop = svcR.top + y;
      const headBot = svcHead.getBoundingClientRect().bottom + y;
      const listBot = svcList.getBoundingClientRect().bottom + y;
      const yPan0 = svcTop - vh - 0.3 * dims.ppu;
      const P = (y - yPan0) / dims.ppu;
      road = {
        P,
        zH: (headBot + rw / 2 + 30 - yPan0 - vh / 2) / dims.ppu,
        zB2: (listBot + rw / 2 + 44 - yPan0 - vh / 2) / dims.ppu,
      };
    }

    const svcBottom = svcR ? svcR.bottom + y : 0;
    const sceneVisible = y < svcBottom + vh * 0.2;
    const sealFold = clamp(sealProg / 0.22);

    if (window.SpedexScene) {
      window.SpedexScene.setScroll({
        truckProg,
        heroToDrive,
        driveOpen,
        numbersProg: numbersEl.getBoundingClientRect().top < vh * 0.85 ? Math.max(0.02, numProg) : 0,
        sealFold,
        sealProg: sealR.top < 0 ? (road && road.P > 0 ? 1 : sealProg) : 0,
        road,
        visible: sceneVisible,
      });
    }

    // Numbers stepped cards (01..04)
    const activeStat = Math.min(3, Math.floor(numProg * 4));
    if (statIndexEl) statIndexEl.textContent = `0${activeStat + 1} / 04`;
    statCards.forEach((c, i) => c.classList.toggle('is-active', i === activeStat));
    statBars.forEach((b, i) => b.classList.toggle('is-active', i === activeStat));

    // Services card active highlight
    svcItems.forEach((item) => {
      const r = item.getBoundingClientRect();
      const mid = r.top + r.height * 0.45;
      item.classList.toggle('is-on', mid > vh * 0.12 && mid < vh * 0.9);
    });

    // How it works horizontal mini-truck
    if (howEl && howFill && howVan) {
      const hp = prog(howEl);
      const pct = 12 + hp * 76;
      howFill.style.width = `${pct}%`;
      howVan.style.left = `${pct}%`;
      const activeStep = Math.min(3, Math.floor(hp * 4));
      howSteps.forEach((s, i) => s.classList.toggle('is-active', i <= activeStep));
    }

    updateHeaderTheme(sealProg, road ? road.P : 0, dims);
  }

  let ticking = false;
  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(() => {
        onScroll();
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  // ---------------------------------------------------
  // VESTABOARD SPLIT-FLAP MATRIX
  // ---------------------------------------------------
  const schedules = {
    all: [
      { time: '06:10', dest: 'HULHUMALÉ', status: 'DEPARTED', bit: 'bit-green' },
      { time: '07:30', dest: 'ADDU CITY', status: 'DEPARTED', bit: 'bit-green' },
      { time: '09:15', dest: 'COLOMBO AIR', status: 'DEPARTED', bit: 'bit-green' },
      { time: '11:20', dest: 'KUALA LUMPUR', status: 'BOARDING', bit: 'bit-amber' },
      { time: '13:05', dest: 'KULHUDHUFFUSHI', status: 'LOADING', bit: 'bit-blue' },
      { time: '15:40', dest: 'DUBAI HUB', status: 'ON TIME', bit: 'bit-muted' },
    ],
    atolls: [
      { time: '06:10', dest: 'HULHUMALÉ', status: 'DEPARTED', bit: 'bit-green' },
      { time: '07:30', dest: 'ADDU CITY', status: 'DEPARTED', bit: 'bit-green' },
      { time: '10:45', dest: 'MAAFUSHI', status: 'BOARDING', bit: 'bit-amber' },
      { time: '13:05', dest: 'KULHUDHUFFUSHI', status: 'LOADING', bit: 'bit-blue' },
      { time: '15:40', dest: 'FUVAHMULAH', status: 'ON TIME', bit: 'bit-muted' },
      { time: '18:15', dest: 'THINADHOO', status: 'ON TIME', bit: 'bit-muted' },
    ],
    intl: [
      { time: '09:15', dest: 'COLOMBO AIR', status: 'DEPARTED', bit: 'bit-green' },
      { time: '11:20', dest: 'KUALA LUMPUR', status: 'BOARDING', bit: 'bit-amber' },
      { time: '14:50', dest: 'COLOMBO SEA', status: 'LOADING', bit: 'bit-blue' },
      { time: '16:30', dest: 'GUANGZHOU', status: 'ON TIME', bit: 'bit-muted' },
      { time: '21:30', dest: 'DUBAI HUB', status: 'ON TIME', bit: 'bit-muted' },
      { time: '23:40', dest: 'SINGAPORE', status: 'ON TIME', bit: 'bit-muted' },
    ],
  };

  const boardEl = document.getElementById('board');
  const boardGridEl = document.getElementById('board-grid');
  const boardPauseBtn = document.getElementById('board-pause');
  const boardTabs = document.querySelectorAll('.board-tab');
  const cityPills = document.querySelectorAll('.city-pill');

  if (boardGridEl && boardEl) {
    const ROWS = 7;
    const COLS = 32;
    const HDR_LINE = '  TIME  DESTINATION     STATUS  ';
    const DRUM = ' ABCDEFGHIJKLMNOPQRSTUVWXYZÉ0123456789:';
    const BIT_CLASSES = ['bit-green', 'bit-amber', 'bit-blue', 'bit-muted'];
    const STATUS_CYCLE = [
      { status: 'ON TIME', bit: 'bit-muted' },
      { status: 'LOADING', bit: 'bit-blue' },
      { status: 'BOARDING', bit: 'bit-amber' },
      { status: 'DEPARTED', bit: 'bit-green' },
    ];
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let activeFilter = 'all';
    let isPaused = false;
    let isBoardVisible = false;
    let liveCycle = 0;
    const cells = [];

    const createFlap = (ch, isHdr = false) => {
      const display = ch === ' ' ? '\u00A0' : ch;
      const el = document.createElement('span');
      el.className = isHdr ? 'flap is-hdr' : 'flap';
      el.dataset.char = ch;
      el.innerHTML = `
        <span class="flap-half flap-top"><span>${display}</span></span>
        <span class="flap-half flap-bot"><span>${display}</span></span>
        <span class="flap-leaf flap-leaf-top"><span>${display}</span></span>
        <span class="flap-leaf flap-leaf-bot"><span>${display}</span></span>
      `;
      return el;
    };

    const setTileState = (tile, ch, bitClass = '') => {
      const display = ch === ' ' ? '\u00A0' : ch;
      tile.dataset.char = ch;
      tile.dataset.bit = bitClass;
      BIT_CLASSES.forEach((cls) => tile.classList.remove(cls));
      if (bitClass) tile.classList.add(bitClass);
      tile.querySelector('.flap-top span').textContent = display;
      tile.querySelector('.flap-bot span').textContent = display;
      tile.querySelector('.flap-leaf-top span').textContent = display;
      tile.querySelector('.flap-leaf-bot span').textContent = display;
    };

    const cancelTileFlip = (tile) => {
      if (tile._flipTimers) {
        tile._flipTimers.forEach((id) => clearTimeout(id));
      }
      tile._flipTimers = [];
      tile._flipToken = (tile._flipToken || 0) + 1;
      tile.classList.remove('is-flipping');
      return tile._flipToken;
    };

    const flipCell = (tile, targetCh, targetBit = '', delayMs = 0, steps = 3) => {
      const next = targetCh || ' ';
      const prev = tile.dataset.char || ' ';
      const prevBit = tile.dataset.bit || '';
      const token = cancelTileFlip(tile);

      if (prev === next && prevBit === targetBit && steps <= 1) return;
      if (reducedMotion) {
        setTileState(tile, next, targetBit);
        return;
      }

      const startTimer = setTimeout(() => {
        if (tile._flipToken !== token) return;
        const seq = [];
        let cursor = Math.max(0, DRUM.indexOf(prev));
        for (let i = 1; i < steps; i++) {
          cursor = (cursor + 3 + (i % 4)) % DRUM.length;
          seq.push(DRUM[cursor]);
        }
        seq.push(next);

        let cur = prev;
        const runStep = (idx) => {
          if (tile._flipToken !== token || idx >= seq.length) return;
          const isLast = idx === seq.length - 1;
          const ch = seq[idx];
          const curDisp = cur === ' ' ? '\u00A0' : cur;
          const nextDisp = ch === ' ' ? '\u00A0' : ch;

          if (isLast) {
            BIT_CLASSES.forEach((cls) => tile.classList.remove(cls));
            if (targetBit) tile.classList.add(targetBit);
          } else if (idx === 0) {
            BIT_CLASSES.forEach((cls) => tile.classList.remove(cls));
          }

          tile.querySelector('.flap-top span').textContent = nextDisp;
          tile.querySelector('.flap-bot span').textContent = curDisp;
          tile.querySelector('.flap-leaf-top span').textContent = curDisp;
          tile.querySelector('.flap-leaf-bot span').textContent = nextDisp;

          tile.classList.remove('is-flipping');
          void tile.offsetWidth;
          tile.classList.add('is-flipping');

          const endTimer = setTimeout(() => {
            if (tile._flipToken !== token) return;
            tile.classList.remove('is-flipping');
            setTileState(tile, ch, isLast ? targetBit : '');
            cur = ch;
            if (!isLast) runStep(idx + 1);
          }, 140);
          tile._flipTimers.push(endTimer);
        };

        runStep(0);
      }, delayMs);

      tile._flipTimers.push(startTimer);
    };

    const formatRowCells = (item) => {
      const time = item.time.padEnd(5, ' ').slice(0, 5);
      const dest = item.dest.padEnd(14, ' ').slice(0, 14);
      const status = item.status.padEnd(8, ' ').slice(0, 8);
      const str = `  ${time} ${dest} ${status} `;
      return Array.from(str).map((ch, col) => ({
        ch,
        bit: col === 0 ? item.bit : '',
      }));
    };

    const writeRow = (rowIdx, item, forceAll = false) => {
      const spec = formatRowCells(item);
      for (let col = 0; col < COLS; col++) {
        const tile = cells[rowIdx][col].flap;
        const { ch, bit } = spec[col];
        if (forceAll || tile.dataset.char !== ch || (tile.dataset.bit || '') !== bit) {
          flipCell(tile, ch, bit, rowIdx * 48 + col * 14, forceAll ? 3 : 2);
        }
      }
    };

    const cycleRowStatus = (dataIdx) => {
      const rows = schedules[activeFilter];
      const item = rows[dataIdx];
      if (!item) return;
      const curIdx = STATUS_CYCLE.findIndex((s) => s.status === item.status);
      const next = STATUS_CYCLE[(curIdx + 1) % STATUS_CYCLE.length];
      item.status = next.status;
      item.bit = next.bit;

      const rowIdx = dataIdx + 1;
      for (let c = 0; c < COLS; c++) cells[rowIdx][c].cell.classList.add('is-hi');
      setTimeout(() => {
        for (let c = 0; c < COLS; c++) cells[rowIdx][c].cell.classList.remove('is-hi');
      }, 700);
      writeRow(rowIdx, item, false);
    };

    // Build 7x32 Vestaboard matrix once
    boardGridEl.innerHTML = '';
    for (let r = 0; r < ROWS; r++) {
      cells[r] = [];
      for (let c = 0; c < COLS; c++) {
        const cell = document.createElement('div');
        cell.className = 'vb-cell';
        cell.dataset.row = String(r);
        cell.dataset.col = String(c);
        const initCh = r === 0 ? HDR_LINE[c] : ' ';
        const flap = createFlap(initCh, r === 0);
        cell.appendChild(flap);
        if (r >= 1) {
          cell.addEventListener('click', () => cycleRowStatus(r - 1));
        }
        boardGridEl.appendChild(cell);
        cells[r][c] = { cell, flap };
      }
    }

    const renderSchedule = (filterKey, animate = true) => {
      activeFilter = filterKey;
      const rows = schedules[filterKey] || schedules.all;
      rows.forEach((item, idx) => {
        const rowIdx = idx + 1;
        if (!animate) {
          const spec = formatRowCells(item);
          for (let col = 0; col < COLS; col++) {
            const tile = cells[rowIdx][col].flap;
            cancelTileFlip(tile);
            setTileState(tile, spec[col].ch, spec[col].bit);
          }
        } else {
          writeRow(rowIdx, item, true);
        }
      });
    };

    const highlightDestination = (cityName) => {
      const targetFilter = ['COLOMBO', 'KUALA LUMPUR', 'DUBAI', 'GUANGZHOU'].includes(cityName)
        ? 'intl'
        : 'atolls';

      const findMatch = (list) => list.findIndex((r) => r.dest.includes(cityName));
      let matchIdx = findMatch(schedules[activeFilter]);
      if (matchIdx === -1) {
        activeFilter = targetFilter;
        boardTabs.forEach((tab) => {
          const on = tab.dataset.filter === targetFilter;
          tab.classList.toggle('is-active', on);
          tab.setAttribute('aria-selected', String(on));
        });
        renderSchedule(targetFilter, true);
        matchIdx = findMatch(schedules[targetFilter]);
      }

      for (let r = 1; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) cells[r][c].cell.classList.remove('is-hi');
      }

      if (matchIdx >= 0) {
        const rowIdx = matchIdx + 1;
        for (let c = 0; c < COLS; c++) cells[rowIdx][c].cell.classList.add('is-hi');
        writeRow(rowIdx, schedules[activeFilter][matchIdx], true);
      } else {
        const feeder = { ...schedules[activeFilter][2], dest: cityName.slice(0, 14) };
        for (let c = 0; c < COLS; c++) cells[3][c].cell.classList.add('is-hi');
        writeRow(3, feeder, true);
      }
    };

    // Initial static fill, then ripple on scroll into view
    renderSchedule('all', false);

    if ('IntersectionObserver' in window) {
      let initialCascaded = false;
      const io = new IntersectionObserver((entries) => {
        isBoardVisible = entries.some((e) => e.isIntersecting);
        if (isBoardVisible && !initialCascaded) {
          initialCascaded = true;
          if (!reducedMotion) {
            renderSchedule(activeFilter, true);
          }
        }
      }, { threshold: 0.18 });
      io.observe(boardEl);
    } else {
      isBoardVisible = true;
    }

    // Periodic gentle status flip
    setInterval(() => {
      if (isPaused || document.hidden || !isBoardVisible || reducedMotion) return;
      liveCycle += 1;
      const rows = schedules[activeFilter];
      cycleRowStatus(liveCycle % rows.length);
    }, 5500);

    // Corridor tabs
    boardTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const filter = tab.dataset.filter || 'all';
        boardTabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle('is-active', active);
          t.setAttribute('aria-selected', String(active));
        });
        cityPills.forEach((p) => p.classList.remove('is-active'));
        renderSchedule(filter, true);
      });
    });

    // Pause / Play control
    if (boardPauseBtn) {
      boardPauseBtn.addEventListener('click', () => {
        isPaused = !isPaused;
        boardPauseBtn.textContent = isPaused ? 'Play' : 'Pause';
      });
    }

    // City pill click
    cityPills.forEach((pill) => {
      pill.addEventListener('click', () => {
        cityPills.forEach((p) => p.classList.toggle('is-active', p === pill));
        highlightDestination(pill.dataset.city || '');
      });
    });
  }

  // ---------------------------------------------------
  // PARCEL TRACKING
  // ---------------------------------------------------
  const trackForm = document.getElementById('track-form');
  const trackInput = document.getElementById('track-input');
  const trackResult = document.getElementById('track-result');
  const trackResId = document.getElementById('track-res-id');
  const trackClose = document.getElementById('track-close');

  if (trackForm && trackResult && trackResId) {
    trackForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = (trackInput.value || '').trim().toUpperCase() || 'SX 4821 7730';
      trackResId.textContent = val;
      trackResult.hidden = false;
    });
    trackClose?.addEventListener('click', () => {
      trackResult.hidden = true;
    });
  }

  // ---------------------------------------------------
  // INTERACTIVE MVR RATE CALCULATOR
  // ---------------------------------------------------
  const rateFrom = document.getElementById('rate-from');
  const rateTo = document.getElementById('rate-to');
  const rateWeight = document.getElementById('rate-weight');
  const rateWeightVal = document.getElementById('rate-weight-val');
  const rateCod = document.getElementById('rate-cod');
  const ratePrice = document.getElementById('rate-price');
  const rateEta = document.getElementById('rate-eta');
  const segBtns = Array.from(document.querySelectorAll('.seg-btn'));
  const rateBookBtn = document.getElementById('rate-book');

  let currentSpeed = 'standard';
  const greaterMale = new Set(['Malé', 'Hulhumalé']);

  function updateRates() {
    if (!rateFrom || !rateTo || !rateWeight || !ratePrice || !rateEta) return;

    const from = rateFrom.value;
    const to = rateTo.value;
    const kg = parseFloat(rateWeight.value);
    rateWeightVal.textContent = `${kg.toFixed(1)} kg`;

    const isIntl = from.includes('(');
    const isLocalMale = greaterMale.has(from) && greaterMale.has(to);

    const sameDayBtn = segBtns.find((b) => b.dataset.speed === 'sameday');
    if (sameDayBtn) {
      sameDayBtn.disabled = !isLocalMale;
      if (!isLocalMale && currentSpeed === 'sameday') {
        currentSpeed = 'express';
        segBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.speed === currentSpeed));
      }
    }

    let base = isIntl ? 220 : isLocalMale ? 35 : 95;
    let perKg = isIntl ? 115 : isLocalMale ? 12 : 28;
    const speedMult = currentSpeed === 'sameday' ? 1.55 : currentSpeed === 'express' ? 1.3 : 1;
    const codFee = rateCod?.checked ? 15 : 0;

    const total = Math.round((base + Math.max(0, kg - 0.5) * perKg) * speedMult + codFee);
    ratePrice.textContent = `MVR ${total.toLocaleString()}`;

    if (currentSpeed === 'sameday') {
      rateEta.textContent = 'Today by 9 pm';
    } else if (isIntl) {
      rateEta.textContent = currentSpeed === 'express' ? '24 hours' : '2 to 4 days';
    } else if (isLocalMale) {
      rateEta.textContent = currentSpeed === 'express' ? 'Same day' : 'Next day';
    } else {
      rateEta.textContent = currentSpeed === 'express' ? 'Next day' : '2 to 3 days';
    }
  }

  segBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      currentSpeed = btn.dataset.speed;
      segBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
      updateRates();
    });
  });

  [rateFrom, rateTo, rateWeight, rateCod].forEach((el) => el?.addEventListener('input', updateRates));
  updateRates();

  // ---------------------------------------------------
  // NATIVE <dialog id="talk"> CONTROLLER
  // ---------------------------------------------------
  const talkDialog = document.getElementById('talk');
  const talkClose = document.getElementById('talk-close');
  const talkForm = document.getElementById('talk-form');
  const talkNote = document.getElementById('talk-note');
  const talkMsg = document.getElementById('talk-msg');
  const topicBtns = Array.from(document.querySelectorAll('.topic'));

  function openTalk(prefill = '') {
    if (!talkDialog) return;
    if (prefill && talkMsg) talkMsg.value = prefill;
    if (!talkDialog.open) talkDialog.showModal();
  }

  document.querySelectorAll('[data-open-talk]').forEach((btn) => {
    btn.addEventListener('click', () => openTalk());
  });

  rateBookBtn?.addEventListener('click', () => {
    const summary = `Pickup quote: ${rateFrom.value} → ${rateTo.value}, ${rateWeight.value} kg (${currentSpeed}, ${ratePrice.textContent}).`;
    openTalk(summary);
  });

  talkClose?.addEventListener('click', () => talkDialog?.close('cancel'));

  talkDialog?.addEventListener('close', () => {
    talkDialog.returnValue = '';
  });

  // Progressive enhancement fallback for browsers without <dialog closedby="any">
  if (talkDialog && !('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e) => {
      const r = talkDialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    talkDialog.addEventListener('pointerdown', (e) => { pressedOutside = outside(e); });
    talkDialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && outside(e)) talkDialog.close('backdrop');
    });
  }

  topicBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      topicBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
    });
  });

  talkForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('talk-name')?.value.trim();
    if (!name) {
      document.getElementById('talk-name')?.focus();
      return;
    }
    if (talkNote) {
      talkNote.textContent = `Thanks, ${name}! Your SpedEx inquiry is ready (demo preview).`;
      talkNote.style.color = '#43CC50';
    }
    setTimeout(() => {
      talkDialog?.close('submitted');
      talkForm.reset();
      if (talkNote) {
        talkNote.textContent = 'Messages stay in your browser on this preview.';
        talkNote.style.color = '';
      }
    }, 1100);
  });

  // ---------------------------------------------------
  // NEWSLETTER FORM
  // ---------------------------------------------------
  const newsForm = document.getElementById('news-form');
  const newsEmail = document.getElementById('news-email');
  const newsMsg = document.getElementById('news-msg');

  newsForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = (newsEmail?.value || '').trim();
    if (!email || !email.includes('@')) {
      newsEmail?.focus();
      return;
    }
    if (newsMsg) {
      newsMsg.textContent = `Subscribed ${email} for monthly SpedEx updates.`;
      newsMsg.style.color = '#43CC50';
    }
    newsForm.reset();
  });
})();
