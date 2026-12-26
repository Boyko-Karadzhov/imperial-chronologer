'use strict';

(() => {
  /* ========================================================================
     CONSTANTS & MEDIUM METADATA
     ======================================================================== */
  const MEDIUM_CONFIG = {
    'Codex / Sourcebook': { color: '#46c4a0', short: 'CODEX' },
    Novel: { color: '#c9a24b', short: 'NOVEL' },
    Novella: { color: '#d48c45', short: 'NOVELLA' },
    'Short Story': { color: '#5ab59c', short: 'SHORT' },
    'Audio Drama': { color: '#a875d4', short: 'AUDIO' },
    'Comic / Graphic Novel': { color: '#e05a6b', short: 'COMIC' },
    'Animated Series': { color: '#4da6e0', short: 'ANIM' },
    'Animated Episode': { color: '#56c2d6', short: 'EPISODE' },
    'Animated Short': { color: '#7c9ae8', short: 'SHORT FILM' },
    Movie: { color: '#e8b838', short: 'MOVIE' },
    'Video Game': { color: '#74c25d', short: 'GAME' }
  };

  const DENSITY_CONFIG = {
    compact: { step: 54, cardWidth: 142, eraGap: 48, padX: 95 },
    standard: { step: 74, cardWidth: 162, eraGap: 64, padX: 115 },
    expanded: { step: 100, cardWidth: 186, eraGap: 84, padX: 135 }
  };

  // 6 alternating vertical lanes (3 above spine, 3 below spine) with clear breathing room
  const SPINE_Y = 315;
  const LANE_OFFSETS = [-246, 100, -166, 20, -88, 180];
  const LANE_CARD_HEIGHT = 72;

  /* ========================================================================
     APPLICATION STATE
     ======================================================================== */
  const state = {
    data: null,
    erasById: new Map(),
    seriesById: new Map(),
    compilationsById: new Map(),
    entriesById: new Map(),
    filteredEntries: [],
    nodeLayout: new Map(), // entryId -> { x, yCard, laneOffset, isAbove, eraId }
    eraBounds: new Map(),  // eraId -> { left, width, count }
    stageWidth: 1200,
    viewMode: 'timeline', // 'timeline' | 'ledger'
    density: 'standard',
    filters: {
      search: '',
      eraId: 'all',
      seriesId: 'all',
      compilationId: 'all',
      mediums: new Set() // empty set = all mediums
    },
    hoveredEntryId: null,
    pinnedSeriesId: null,
    activeDialogEntryId: null
  };

  /* ========================================================================
     DOM REFERENCES
     ======================================================================== */
  const dom = {
    statVisible: document.getElementById('stat-visible'),
    statSeries: document.getElementById('stat-series'),
    statMediums: document.getElementById('stat-mediums'),
    sourceLabel: document.getElementById('archive-source-label'),
    jsonFileInput: document.getElementById('json-file-input'),

    eraJumpList: document.getElementById('era-jump-list'),
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    eraFilter: document.getElementById('era-filter'),
    seriesFilter: document.getElementById('series-filter'),
    compilationFilter: document.getElementById('compilation-filter'),
    mediumChips: document.getElementById('medium-chips'),
    zoomSelect: document.getElementById('zoom-select'),
    unpinSeriesBtn: document.getElementById('unpin-series-btn'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    emptyResetBtn: document.getElementById('empty-reset-btn'),

    viewTimelineBtn: document.getElementById('view-timeline-btn'),
    viewLedgerBtn: document.getElementById('view-ledger-btn'),
    timelineToolbar: document.getElementById('timeline-toolbar'),

    telemetryRibbon: document.querySelector('.telemetry-ribbon'),
    telemetryMode: document.getElementById('telemetry-mode'),
    telemetryTitle: document.getElementById('telemetry-title'),
    telemetryMeta: document.getElementById('telemetry-meta'),
    telemetrySeriesBox: document.getElementById('telemetry-series-box'),
    telemetrySeriesName: document.getElementById('telemetry-series-name'),
    telemetrySeriesCount: document.getElementById('telemetry-series-count'),
    liveAnnouncer: document.getElementById('live-announcer'),

    timelineView: document.getElementById('timeline-view'),
    timelineViewport: document.getElementById('timeline-viewport'),
    timelineStage: document.getElementById('timeline-stage'),
    eraBandsLayer: document.getElementById('era-bands-layer'),
    seriesArcsLayer: document.getElementById('series-arcs-layer'),
    timelineNodesLayer: document.getElementById('timeline-nodes-layer'),

    minimapTrack: document.getElementById('minimap-track'),
    minimapEras: document.getElementById('minimap-eras'),
    minimapDots: document.getElementById('minimap-dots'),
    minimapViewportBox: document.getElementById('minimap-viewport-box'),

    ledgerView: document.getElementById('ledger-view'),
    ledgerContainer: document.getElementById('ledger-container'),
    emptyState: document.getElementById('empty-state'),

    hoverCard: document.getElementById('hover-card'),
    hcDate: document.getElementById('hc-date'),
    hcMedium: document.getElementById('hc-medium'),
    hcTitle: document.getElementById('hc-title'),
    hcAuthor: document.getElementById('hc-author'),
    hcSeries: document.getElementById('hc-series'),
    hcCompilation: document.getElementById('hc-compilation'),
    hcRelease: document.getElementById('hc-release'),

    dialog: document.getElementById('entry-dialog'),
    dossierCloseTop: document.getElementById('dossier-close-top'),
    dossierEra: document.getElementById('dossier-era'),
    dossierMediums: document.getElementById('dossier-mediums'),
    dossierTitle: document.getElementById('dossier-title'),
    dossierSeriesSubtitle: document.getElementById('dossier-series-subtitle'),
    dossierFacts: document.getElementById('dossier-facts'),
    dossierCompilationBanner: document.getElementById('dossier-compilation-banner'),
    dossierSummary: document.getElementById('dossier-summary'),
    dossierTimeNotes: document.getElementById('dossier-time-notes'),
    dossierFactionsSection: document.getElementById('dossier-factions-section'),
    dossierFactions: document.getElementById('dossier-factions'),
    dossierSeriesSection: document.getElementById('dossier-series-section'),
    dossierSeriesHeading: document.getElementById('dossier-series-heading'),
    dossierSeriesList: document.getElementById('dossier-series-list'),
    dossierPinSeriesBtn: document.getElementById('dossier-pin-series-btn'),
    dossierLocateBtn: document.getElementById('dossier-locate-btn')
  };

  // Maps for fast DOM highlighting without full re-renders
  const nodeElementsById = new Map();
  const minimapDotById = new Map();
  const ledgerRowById = new Map();

  /* ========================================================================
     UTILITIES
     ======================================================================== */
  function mediumInfo(medium) {
    return MEDIUM_CONFIG[medium] || { color: '#c9a24b', short: String(medium || 'LORE').toUpperCase().slice(0, 8) };
  }

  function normalizeEntry(raw) {
    const mediums = Array.isArray(raw.mediums) && raw.mediums.length > 0
      ? [...new Set(raw.mediums.filter(Boolean))]
      : raw.medium
        ? [raw.medium]
        : ['Novel'];

    let containedIn = [];
    if (Array.isArray(raw.containedIn)) {
      containedIn = raw.containedIn.filter((c) => c && c.compilationId);
    } else if (raw.containedIn && raw.containedIn.compilationId) {
      containedIn = [raw.containedIn];
    }

    const standaloneRelease =
      typeof raw.standaloneRelease === 'boolean' ? raw.standaloneRelease : containedIn.length === 0;

    return {
      ...raw,
      mediums,
      containedIn,
      standaloneRelease
    };
  }

  function primaryMedium(item) {
    return item.mediums[0];
  }

  function formatMediumsList(item) {
    return item.mediums.join(' · ');
  }

  function releaseStatusLabel(item) {
    if (item.standaloneRelease && item.containedIn.length > 0) return 'Standalone + Compiled';
    if (item.standaloneRelease) return 'Standalone Release';
    return 'Compilation-Exclusive';
  }

  function formatReleaseDate(iso) {
    if (!iso) return 'Unknown';
    const parts = String(iso).split('-');
    if (parts.length === 1) return parts[0];
    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2] || 1);
    const d = new Date(Date.UTC(year, month, day));
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: parts[2] ? 'numeric' : undefined, timeZone: 'UTC' });
  }

  function announce(msg) {
    dom.liveAnnouncer.textContent = '';
    requestAnimationFrame(() => {
      dom.liveAnnouncer.textContent = msg;
    });
  }

  function clearEl(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  /* ========================================================================
     DATA INITIALIZATION & INDEXING
     ======================================================================== */
  function loadDataset(rawData, sourceText) {
    if (!rawData || !Array.isArray(rawData.entries)) {
      throw new Error('Invalid archive JSON: missing "entries" array.');
    }

    const sortedEntries = rawData.entries
      .map(normalizeEntry)
      .sort((a, b) => (a.inGameTime?.sortYear ?? 0) - (b.inGameTime?.sortYear ?? 0));

    const eras = Array.isArray(rawData.eras)
      ? [...rawData.eras].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      : [];

    state.data = {
      ...rawData,
      eras,
      series: Array.isArray(rawData.series) ? rawData.series : [],
      compilations: Array.isArray(rawData.compilations) ? rawData.compilations : [],
      entries: sortedEntries
    };

    state.erasById = new Map(state.data.eras.map((e) => [e.id, e]));
    state.seriesById = new Map(state.data.series.map((s) => [s.id, s]));
    state.compilationsById = new Map(state.data.compilations.map((c) => [c.id, c]));
    state.entriesById = new Map(state.data.entries.map((e) => [e.id, e]));

    state.pinnedSeriesId = null;
    state.hoveredEntryId = null;

    dom.sourceLabel.textContent = sourceText;

    populateFilterControls();
    applyFiltersAndRender();
  }

  function populateFilterControls() {
    // Eras dropdown & Quick-Jump Nav
    clearEl(dom.eraFilter);
    const allEraOpt = document.createElement('option');
    allEraOpt.value = 'all';
    allEraOpt.textContent = 'All Imperial Eras';
    dom.eraFilter.appendChild(allEraOpt);

    clearEl(dom.eraJumpList);
    for (const era of state.data.eras) {
      const count = state.data.entries.filter((e) => e.eraId === era.id).length;

      const opt = document.createElement('option');
      opt.value = era.id;
      opt.textContent = `${era.shortName} (${era.imperialRange}) [${count}]`;
      dom.eraFilter.appendChild(opt);

      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'era-jump-btn';
      btn.style.setProperty('--era-color', era.color);
      btn.dataset.eraId = era.id;
      btn.innerHTML = '';

      const nameSpan = document.createElement('span');
      nameSpan.textContent = era.shortName;
      const countSpan = document.createElement('span');
      countSpan.className = 'era-jump-count';
      countSpan.textContent = String(count);

      btn.append(nameSpan, countSpan);
      btn.addEventListener('click', () => jumpToEra(era.id));
      li.appendChild(btn);
      dom.eraJumpList.appendChild(li);
    }

    // Series dropdown
    clearEl(dom.seriesFilter);
    const baseSeriesOpts = [
      ['all', 'All Series & Standalones'],
      ['__series_only__', 'Only Multi-Entry Series'],
      ['__standalone__', 'Standalones Only']
    ];
    for (const [val, label] of baseSeriesOpts) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label;
      dom.seriesFilter.appendChild(opt);
    }
    const sortedSeries = [...state.data.series].sort((a, b) => a.name.localeCompare(b.name));
    for (const s of sortedSeries) {
      const count = state.data.entries.filter((e) => e.seriesId === s.id).length;
      if (count === 0) continue;
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = `${s.name} (${count})`;
      dom.seriesFilter.appendChild(opt);
    }

    // Compilations dropdown
    clearEl(dom.compilationFilter);
    const baseCompOpts = [
      ['all', 'All Sources'],
      ['__compiled_only__', 'All Compiled Works (Anthology / Omnibus)'],
      ['__standalone_and_compiled__', 'Standalone + Compiled Only'],
      ['__compilation_exclusive__', 'Compilation-Exclusive Only'],
      ['__multi_compiled__', 'Compiled in Multiple Books'],
      ['__standalone_only__', 'Standalone-Only (Never Compiled)']
    ];
    for (const [val, label] of baseCompOpts) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label;
      dom.compilationFilter.appendChild(opt);
    }

    const compGroups = [
      { label: 'Anthologies & Short Fiction Collections', match: (m) => m === 'Anthology' || m === 'Script Collection' },
      { label: 'Omnibuses & Boxed Sets', match: (m) => m === 'Omnibus' || m === 'Boxed Set' || m === 'Graphic Novel Omnibus' },
      { label: 'Audio & Animated Anthologies', match: (m) => m === 'Audio Anthology' || m === 'Animated Anthology' }
    ];

    const usedCompIds = new Set();
    for (const group of compGroups) {
      const optgroup = document.createElement('optgroup');
      optgroup.label = group.label;
      const items = state.data.compilations
        .filter((c) => group.match(c.medium))
        .map((c) => ({
          comp: c,
          count: state.data.entries.filter((e) => e.containedIn.some((x) => x.compilationId === c.id)).length
        }))
        .filter((x) => x.count > 0);
      if (items.length === 0) continue;
      for (const { comp, count } of items) {
        usedCompIds.add(comp.id);
        const opt = document.createElement('option');
        opt.value = comp.id;
        opt.textContent = `${comp.title} (${count})`;
        optgroup.appendChild(opt);
      }
      dom.compilationFilter.appendChild(optgroup);
    }

    // Any other compilation mediums fallback
    for (const comp of state.data.compilations) {
      if (usedCompIds.has(comp.id)) continue;
      const count = state.data.entries.filter((e) => e.containedIn.some((x) => x.compilationId === comp.id)).length;
      if (count === 0) continue;
      const opt = document.createElement('option');
      opt.value = comp.id;
      opt.textContent = `${comp.title} (${count})`;
      dom.compilationFilter.appendChild(opt);
    }

    // Medium Filter Chips (counts entries that include each medium in their mediums array)
    clearEl(dom.mediumChips);
    const mediumCounts = new Map();
    for (const e of state.data.entries) {
      for (const med of e.mediums) {
        mediumCounts.set(med, (mediumCounts.get(med) || 0) + 1);
      }
    }
    const mediums = [...mediumCounts.keys()].sort();
    for (const med of mediums) {
      const info = mediumInfo(med);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'medium-chip';
      btn.dataset.medium = med;
      btn.setAttribute('aria-pressed', 'false');
      btn.style.setProperty('--chip-color', info.color);

      const dot = document.createElement('span');
      dot.className = 'medium-dot';
      dot.setAttribute('aria-hidden', 'true');

      const txt = document.createElement('span');
      txt.textContent = `${med} (${mediumCounts.get(med)})`;

      btn.append(dot, txt);
      btn.addEventListener('click', () => {
        if (state.filters.mediums.has(med)) {
          state.filters.mediums.delete(med);
          btn.setAttribute('aria-pressed', 'false');
        } else {
          state.filters.mediums.add(med);
          btn.setAttribute('aria-pressed', 'true');
        }
        applyFiltersAndRender();
      });
      dom.mediumChips.appendChild(btn);
    }
  }

  /* ========================================================================
     FILTERING
     ======================================================================== */
  function applyFiltersAndRender() {
    const q = state.filters.search.trim().toLowerCase();
    const { eraId, seriesId, compilationId, mediums } = state.filters;

    state.filteredEntries = state.data.entries.filter((item) => {
      if (eraId !== 'all' && item.eraId !== eraId) return false;

      if (seriesId === '__series_only__' && !item.seriesId) return false;
      else if (seriesId === '__standalone__' && item.seriesId) return false;
      else if (seriesId !== 'all' && seriesId !== '__series_only__' && seriesId !== '__standalone__' && item.seriesId !== seriesId) {
        return false;
      }

      if (compilationId === '__compiled_only__' && item.containedIn.length === 0) return false;
      else if (compilationId === '__standalone_and_compiled__' && !(item.standaloneRelease && item.containedIn.length > 0)) return false;
      else if (compilationId === '__compilation_exclusive__' && !(!item.standaloneRelease && item.containedIn.length > 0)) return false;
      else if (compilationId === '__multi_compiled__' && item.containedIn.length < 2) return false;
      else if (compilationId === '__standalone_only__' && !(item.standaloneRelease && item.containedIn.length === 0)) return false;
      else if (
        compilationId !== 'all' &&
        !compilationId.startsWith('__') &&
        !item.containedIn.some((c) => c.compilationId === compilationId)
      ) {
        return false;
      }

      if (mediums.size > 0 && !item.mediums.some((m) => mediums.has(m))) return false;

      if (q) {
        const compTexts = item.containedIn.flatMap((c) => {
          const full = state.compilationsById.get(c.compilationId);
          return [c.title, full?.medium || ''];
        });
        const haystack = [
          item.title,
          item.series || '',
          ...(item.authors || []),
          ...item.mediums,
          releaseStatusLabel(item),
          item.inGameTime?.display || '',
          ...compTexts,
          ...(item.factions || []),
          item.summary || ''
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    // Update header stats
    const visibleSeries = new Set(state.filteredEntries.filter((e) => e.seriesId).map((e) => e.seriesId));
    const visibleMediums = new Set(state.filteredEntries.flatMap((e) => e.mediums));
    dom.statVisible.textContent = String(state.filteredEntries.length);
    dom.statSeries.textContent = String(visibleSeries.size);
    dom.statMediums.textContent = String(visibleMediums.size);

    const hasEntries = state.filteredEntries.length > 0;
    dom.emptyState.hidden = hasEntries;
    dom.timelineView.hidden = !hasEntries || state.viewMode !== 'timeline';
    dom.ledgerView.hidden = !hasEntries || state.viewMode !== 'ledger';

    if (hasEntries) {
      if (state.viewMode === 'timeline') {
        renderTimeline();
      } else {
        renderLedger();
      }
      refreshHighlights();
    } else {
      resetTelemetry();
    }

    announce(`Showing ${state.filteredEntries.length} Warhammer 40,000 lore entries in chronological order.`);
  }

  /* ========================================================================
     TIMELINE RENDERING ENGINE (CHRONOLOGICAL + ERA BANDS + MINIMAP)
     ======================================================================== */
  function renderTimeline() {
    const cfg = DENSITY_CONFIG[state.density] || DENSITY_CONFIG.standard;
    const entries = state.filteredEntries;

    state.nodeLayout.clear();
    state.eraBounds.clear();
    nodeElementsById.clear();
    minimapDotById.clear();

    // Group visible entries by era in chronological order
    const activeEras = state.data.eras
      .map((era) => ({
        era,
        items: entries.filter((e) => e.eraId === era.id)
      }))
      .filter((g) => g.items.length > 0);

    // Compute horizontal X positions & Era Band bounds
    let cursorX = cfg.padX;
    for (let gIdx = 0; gIdx < activeEras.length; gIdx++) {
      const { era, items } = activeEras[gIdx];
      const bandStart = cursorX - Math.round(cfg.step * 0.65);

      items.forEach((item, idx) => {
        const x = cursorX + idx * cfg.step;
        const laneOffset = LANE_OFFSETS[idx % LANE_OFFSETS.length];
        const isAbove = laneOffset < 0;
        state.nodeLayout.set(item.id, {
          x,
          laneOffset,
          isAbove,
          eraId: era.id
        });
      });

      const lastX = cursorX + (items.length - 1) * cfg.step;
      const bandEnd = lastX + Math.round(cfg.step * 0.65);
      const minBandWidth = Math.max(bandEnd - bandStart, 236);

      state.eraBounds.set(era.id, {
        left: bandStart,
        width: minBandWidth,
        count: items.length
      });

      cursorX = bandStart + minBandWidth + cfg.eraGap;
    }

    const viewportWidth = dom.timelineViewport.clientWidth || 1200;
    const totalWidth = Math.max(cursorX + cfg.padX, viewportWidth);
    state.stageWidth = totalWidth;

    dom.timelineStage.style.width = `${totalWidth}px`;
    dom.timelineStage.style.setProperty('--card-width', `${cfg.cardWidth}px`);

    // 1. Render Era Bands
    clearEl(dom.eraBandsLayer);
    const bandsFrag = document.createDocumentFragment();
    for (const { era } of activeEras) {
      const b = state.eraBounds.get(era.id);
      const band = document.createElement('div');
      band.className = 'era-band';
      band.style.left = `${b.left}px`;
      band.style.width = `${b.width}px`;
      band.style.setProperty('--era-color', era.color);

      const head = document.createElement('div');
      head.className = 'era-band-header';

      const name = document.createElement('span');
      name.className = 'era-band-name';
      name.textContent = era.name;

      const range = document.createElement('span');
      range.className = 'era-band-range';
      range.textContent = `${era.imperialRange} · ${b.count} ${b.count === 1 ? 'record' : 'records'}`;

      head.append(name, range);
      band.appendChild(head);
      bandsFrag.appendChild(band);
    }
    dom.eraBandsLayer.appendChild(bandsFrag);

    // 2. Render Timeline Nodes
    clearEl(dom.timelineNodesLayer);
    const nodesFrag = document.createDocumentFragment();
    const stageHeight = dom.timelineViewport.clientHeight || 600;
    const spineY = SPINE_Y;

    for (const item of entries) {
      const pos = state.nodeLayout.get(item.id);
      const med = mediumInfo(primaryMedium(item));

      const li = document.createElement('li');
      li.className = 'timeline-node-item';
      li.dataset.entryId = item.id;
      if (item.seriesId) li.dataset.seriesId = item.seriesId;
      if (item.containedIn.length > 0) {
        li.dataset.compilationIds = item.containedIn.map((c) => c.compilationId).join(',');
      }
      li.style.left = `${pos.x}px`;
      li.style.setProperty('--node-color', med.color);

      // Vertical Stem connecting spine to card
      const stem = document.createElement('div');
      stem.className = 'node-stem';
      if (pos.isAbove) {
        const cardBottomY = spineY + pos.laneOffset + LANE_CARD_HEIGHT;
        const stemTop = Math.min(cardBottomY, spineY);
        stem.style.top = `${stemTop}px`;
        stem.style.height = `${Math.max(4, spineY - stemTop)}px`;
      } else {
        const cardTopY = spineY + pos.laneOffset;
        stem.style.top = `${spineY}px`;
        stem.style.height = `${Math.max(4, cardTopY - spineY)}px`;
      }

      // Spine Pin Dot
      const pin = document.createElement('div');
      pin.className = 'node-spine-pin';

      // Interactive Button Plinth
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'node-btn';
      btn.style.top = `${spineY + pos.laneOffset}px`;
      const compAria =
        item.containedIn.length > 0
          ? `, compiled in ${item.containedIn.map((c) => c.title).join(', ')}`
          : '';
      btn.setAttribute(
        'aria-label',
        `${item.title}, ${formatMediumsList(item)}, ${item.inGameTime.display}${item.series ? `, series: ${item.series}` : ''}${compAria}`
      );

      const topMeta = document.createElement('div');
      topMeta.className = 'node-top-meta';

      const dateSpan = document.createElement('span');
      dateSpan.className = 'node-date-text';
      dateSpan.textContent = compactDate(item.inGameTime.display);

      const medWrap = document.createElement('span');
      medWrap.className = 'node-medium-badges';
      for (const mName of item.mediums) {
        const mInfo = mediumInfo(mName);
        const medBadge = document.createElement('span');
        medBadge.className = 'node-medium-code';
        medBadge.style.setProperty('--badge-color', mInfo.color);
        medBadge.textContent = mInfo.short;
        medWrap.appendChild(medBadge);
      }

      topMeta.append(dateSpan, medWrap);

      const titleSpan = document.createElement('span');
      titleSpan.className = 'node-title';
      titleSpan.textContent = item.title;

      const subSpan = document.createElement('span');
      subSpan.className = 'node-series-tag';
      if (item.series) {
        subSpan.textContent = item.series;
      } else if (item.containedIn.length === 1) {
        const cMeta = state.compilationsById.get(item.containedIn[0].compilationId);
        subSpan.className = 'node-compiled-pip';
        subSpan.textContent = `${cMeta?.medium || 'Compiled'}: ${item.containedIn[0].title}`;
      } else if (item.containedIn.length > 1) {
        subSpan.className = 'node-compiled-pip';
        subSpan.textContent = `In ${item.containedIn.length} books: ${item.containedIn[0].title}…`;
      } else {
        subSpan.textContent = item.authors.join(', ');
      }

      btn.append(topMeta, titleSpan, subSpan);

      // Hover, Focus, and Click Handlers
      btn.addEventListener('pointerenter', (e) => {
        setHoverEntry(item.id, e.clientX, e.clientY);
      });
      btn.addEventListener('pointermove', (e) => {
        if (state.hoveredEntryId === item.id) {
          positionHoverCard(e.clientX, e.clientY);
        }
      });
      btn.addEventListener('pointerleave', () => {
        if (state.hoveredEntryId === item.id) {
          clearHoverEntry();
        }
      });
      btn.addEventListener('focus', () => {
        const rect = btn.getBoundingClientRect();
        setHoverEntry(item.id, rect.left + rect.width / 2, rect.top);
      });
      btn.addEventListener('blur', () => {
        if (state.hoveredEntryId === item.id) {
          clearHoverEntry();
        }
      });
      btn.addEventListener('click', (e) => {
        if (e.shiftKey && item.seriesId) {
          togglePinSeries(item.seriesId);
          return;
        }
        openEntryDialog(item.id);
      });

      li.append(stem, pin, btn);
      nodesFrag.appendChild(li);
      nodeElementsById.set(item.id, li);
    }

    dom.timelineNodesLayer.appendChild(nodesFrag);

    // 3. Configure SVG Arcs Layer size
    dom.seriesArcsLayer.setAttribute('viewBox', `0 0 ${totalWidth} ${stageHeight}`);
    dom.seriesArcsLayer.setAttribute('width', String(totalWidth));
    dom.seriesArcsLayer.setAttribute('height', String(stageHeight));

    // 4. Render Minimap
    renderMinimap(activeEras, entries, totalWidth);
    updateMinimapViewportBox();
  }

  function compactDate(displayStr) {
    if (!displayStr) return 'M??';
    // Strip parenthetical sub-labels for concise card header
    return displayStr.replace(/\s*\([^)]*\)\s*/g, '').trim();
  }

  function renderMinimap(activeEras, entries, totalWidth) {
    clearEl(dom.minimapEras);
    const eraFrag = document.createDocumentFragment();
    for (const { era } of activeEras) {
      const b = state.eraBounds.get(era.id);
      const seg = document.createElement('div');
      seg.className = 'minimap-era-seg';
      seg.style.position = 'absolute';
      seg.style.left = `${(b.left / totalWidth) * 100}%`;
      seg.style.width = `${(b.width / totalWidth) * 100}%`;
      seg.style.setProperty('--era-color', era.color);
      eraFrag.appendChild(seg);
    }
    dom.minimapEras.appendChild(eraFrag);

    clearEl(dom.minimapDots);
    const dotFrag = document.createDocumentFragment();
    for (const item of entries) {
      const pos = state.nodeLayout.get(item.id);
      if (!pos) continue;
      const dot = document.createElement('div');
      dot.className = 'minimap-dot';
      dot.style.left = `${(pos.x / totalWidth) * 100}%`;
      dotFrag.appendChild(dot);
      minimapDotById.set(item.id, dot);
    }
    dom.minimapDots.appendChild(dotFrag);
  }

  function updateMinimapViewportBox() {
    if (state.viewMode !== 'timeline' || !state.stageWidth) return;
    const vp = dom.timelineViewport;
    const leftPct = (vp.scrollLeft / state.stageWidth) * 100;
    const widthPct = Math.min(100, (vp.clientWidth / state.stageWidth) * 100);
    dom.minimapViewportBox.style.left = `${Math.max(0, Math.min(100 - widthPct, leftPct))}%`;
    dom.minimapViewportBox.style.width = `${widthPct}%`;
  }

  /* ========================================================================
     SERIES HOVER HIGHLIGHTING & SVG CONNECTOR ARCS
     ======================================================================== */
  function setHoverEntry(entryId, clientX, clientY) {
    state.hoveredEntryId = entryId;
    refreshHighlights();

    const item = state.entriesById.get(entryId);
    if (item && state.viewMode === 'timeline') {
      showHoverCard(item, clientX, clientY);
    }
  }

  function clearHoverEntry() {
    state.hoveredEntryId = null;
    hideHoverCard();
    refreshHighlights();
  }

  function togglePinSeries(seriesId) {
    state.pinnedSeriesId = state.pinnedSeriesId === seriesId ? null : seriesId;
    dom.unpinSeriesBtn.hidden = !state.pinnedSeriesId;
    if (state.pinnedSeriesId) {
      const s = state.seriesById.get(state.pinnedSeriesId);
      dom.unpinSeriesBtn.textContent = `Unpin: ${s ? s.name : 'Series'}`;
      announce(`Pinned series ${s ? s.name : ''} on timeline.`);
    } else {
      announce('Cleared pinned series.');
    }
    refreshHighlights();
  }

  function refreshHighlights() {
    const hoveredItem = state.hoveredEntryId ? state.entriesById.get(state.hoveredEntryId) : null;

    // Determine active highlight target: hovered item's series > pinned series > hovered compilation(s) > hovered standalone
    let targetSeriesId = hoveredItem?.seriesId || state.pinnedSeriesId || null;
    let targetCompilationIds =
      !targetSeriesId && hoveredItem && hoveredItem.containedIn.length > 0
        ? new Set(hoveredItem.containedIn.map((c) => c.compilationId))
        : null;

    const highlightedEntries = [];
    const highlightedIds = new Set();

    if (targetSeriesId) {
      for (const e of state.filteredEntries) {
        if (e.seriesId === targetSeriesId) {
          highlightedEntries.push(e);
          highlightedIds.add(e.id);
        }
      }
    } else if (targetCompilationIds && targetCompilationIds.size > 0) {
      for (const e of state.filteredEntries) {
        if (e.containedIn.some((c) => targetCompilationIds.has(c.compilationId))) {
          highlightedEntries.push(e);
          highlightedIds.add(e.id);
        }
      }
    } else if (hoveredItem) {
      highlightedEntries.push(hoveredItem);
      highlightedIds.add(hoveredItem.id);
    }

    const hasHighlight = highlightedIds.size > 0;
    const isCompilationMode = Boolean(targetCompilationIds && targetCompilationIds.size > 0);

    // Update Timeline Nodes + Minimap Pins
    if (state.viewMode === 'timeline') {
      dom.timelineStage.classList.toggle('has-highlight', hasHighlight);

      for (const [id, el] of nodeElementsById.entries()) {
        const isHl = highlightedIds.has(id);
        const isAnchor = id === state.hoveredEntryId;
        el.classList.toggle('is-highlighted', isHl);
        el.classList.toggle('is-compilation-highlighted', isHl && isCompilationMode);
        el.classList.toggle('is-anchor-hovered', isAnchor);

        const dot = minimapDotById.get(id);
        if (dot) {
          dot.classList.toggle('is-highlighted', isHl);
          dot.classList.toggle('is-anchor-hovered', isAnchor);
        }
      }

      drawSeriesArcs(highlightedEntries, isCompilationMode);
    } else {
      // Update Ledger Rows
      dom.ledgerView.classList.toggle('has-highlight', hasHighlight);
      for (const [id, row] of ledgerRowById.entries()) {
        row.classList.toggle('is-highlighted', highlightedIds.has(id));
        row.classList.toggle('is-anchor-hovered', id === state.hoveredEntryId);
      }
    }

    // Update Telemetry Ribbon
    updateTelemetry(hoveredItem, targetSeriesId, targetCompilationIds, highlightedEntries);
  }

  function drawSeriesArcs(highlightedEntries, isCompilationMode) {
    clearEl(dom.seriesArcsLayer);
    if (highlightedEntries.length < 2) return;

    const spineY = SPINE_Y;
    const svgNS = 'http://www.w3.org/2000/svg';
    const frag = document.createDocumentFragment();

    for (let i = 0; i < highlightedEntries.length - 1; i++) {
      const p1 = state.nodeLayout.get(highlightedEntries[i].id);
      const p2 = state.nodeLayout.get(highlightedEntries[i + 1].id);
      if (!p1 || !p2) continue;

      const dx = Math.abs(p2.x - p1.x);
      // Graceful arch height scaled to horizontal distance, alternating above/below spine
      const arcHeight = Math.min(210, Math.max(38, dx * 0.22));
      const direction = i % 2 === 0 ? -1 : 1;
      const midX = (p1.x + p2.x) / 2;
      const ctrlY = spineY + direction * arcHeight;

      const pathEl = document.createElementNS(svgNS, 'path');
      pathEl.setAttribute('d', `M ${p1.x} ${spineY} Q ${midX} ${ctrlY} ${p2.x} ${spineY}`);
      pathEl.setAttribute('class', `series-arc-path${isCompilationMode ? ' is-compilation-arc' : ''}`);
      frag.appendChild(pathEl);
    }

    dom.seriesArcsLayer.appendChild(frag);
  }

  function updateTelemetry(hoveredItem, targetSeriesId, targetCompilationIds, highlightedEntries) {
    if (!hoveredItem && !state.pinnedSeriesId) {
      resetTelemetry();
      return;
    }

    if (hoveredItem) {
      dom.telemetryRibbon.classList.toggle('is-series-active', Boolean(targetSeriesId));
      dom.telemetryMode.textContent = hoveredItem.inGameTime.display;
      dom.telemetryTitle.textContent = hoveredItem.title;

      let compText = '';
      if (hoveredItem.containedIn.length > 0) {
        const titles = hoveredItem.containedIn.map((c) => `"${c.title}"`).join(', ');
        compText = hoveredItem.standaloneRelease
          ? ` • Standalone + In ${titles}`
          : ` • Compiled in ${titles}`;
      }
      dom.telemetryMeta.textContent = `${formatMediumsList(hoveredItem)} • ${hoveredItem.authors.join(', ')} • Released ${formatReleaseDate(hoveredItem.releaseDate)}${compText}`;

      if (targetSeriesId) {
        const sObj = state.seriesById.get(targetSeriesId);
        const posInSeries = highlightedEntries.findIndex((e) => e.id === hoveredItem.id) + 1;
        dom.telemetrySeriesBox.hidden = false;
        dom.telemetrySeriesName.textContent = `SERIES: ${sObj ? sObj.name : hoveredItem.series}`;
        dom.telemetrySeriesCount.textContent = `#${posInSeries} of ${highlightedEntries.length} visible`;
      } else if (targetCompilationIds && targetCompilationIds.size > 0) {
        const firstComp = hoveredItem.containedIn[0];
        const compLabel =
          hoveredItem.containedIn.length === 1
            ? `COMPILATION: ${firstComp.title}`
            : `IN ${hoveredItem.containedIn.length} COMPILATIONS: ${firstComp.title} +${hoveredItem.containedIn.length - 1}`;
        dom.telemetrySeriesBox.hidden = false;
        dom.telemetrySeriesName.textContent = compLabel;
        dom.telemetrySeriesCount.textContent = `${highlightedEntries.length} related visible`;
      } else {
        dom.telemetrySeriesBox.hidden = false;
        dom.telemetrySeriesName.textContent = 'STANDALONE CHRONICLE';
        dom.telemetrySeriesCount.textContent = 'Single Entry';
      }
      return;
    }

    // Pinned series only (not currently hovering)
    const sObj = state.seriesById.get(state.pinnedSeriesId);
    dom.telemetryRibbon.classList.add('is-series-active');
    dom.telemetryMode.textContent = 'SERIES PINNED';
    dom.telemetryTitle.textContent = sObj ? sObj.name : 'Pinned Series';
    dom.telemetryMeta.textContent = sObj?.description || 'Hover any node to inspect individual chronicles in this series.';
    dom.telemetrySeriesBox.hidden = false;
    dom.telemetrySeriesName.textContent = 'HIGHLIGHTED ACROSS TIMELINE';
    dom.telemetrySeriesCount.textContent = `${highlightedEntries.length} visible`;
  }

  function resetTelemetry() {
    dom.telemetryRibbon.classList.remove('is-series-active');
    dom.telemetryMode.textContent = 'AWAITING SELECTION';
    dom.telemetryTitle.textContent = 'Hover or focus any node on the timeline to highlight its entire series chronologically';
    dom.telemetryMeta.textContent = 'Click any point to open its full Administratum dossier, Shift+Click to pin a series, or drag to traverse 60M BCE–M42.';
    dom.telemetrySeriesBox.hidden = true;
  }

  /* ========================================================================
     FLOATING HOVER CARD
     ======================================================================== */
  function showHoverCard(item, clientX, clientY) {
    dom.hcDate.textContent = item.inGameTime.display;
    dom.hcMedium.textContent = formatMediumsList(item);
    dom.hcTitle.textContent = item.title;
    dom.hcAuthor.textContent = `By ${item.authors.join(', ')}`;

    if (item.series) {
      const count = state.filteredEntries.filter((e) => e.seriesId === item.seriesId).length;
      dom.hcSeries.textContent = `Series: ${item.series} (${count} highlighted)`;
      dom.hcSeries.hidden = false;
    } else {
      dom.hcSeries.textContent = 'Standalone Chronicle';
      dom.hcSeries.hidden = false;
    }

    if (item.containedIn.length > 0) {
      const prefix = item.standaloneRelease ? 'Standalone + In: ' : 'Compiled in: ';
      const shown = item.containedIn.slice(0, 3).map((c) => c.title).join(' • ');
      const extra = item.containedIn.length > 3 ? ` (+${item.containedIn.length - 3} more)` : '';
      dom.hcCompilation.textContent = `${prefix}${shown}${extra}`;
      dom.hcCompilation.hidden = false;
    } else {
      dom.hcCompilation.hidden = true;
    }

    dom.hcRelease.textContent = `Released: ${formatReleaseDate(item.releaseDate)} • Click for full dossier`;
    dom.hoverCard.hidden = false;
    positionHoverCard(clientX, clientY);
  }

  function positionHoverCard(clientX, clientY) {
    if (dom.hoverCard.hidden) return;
    const pad = 16;
    const cardW = dom.hoverCard.offsetWidth || 300;
    const cardH = dom.hoverCard.offsetHeight || 150;

    let left = clientX + 18;
    let top = clientY - cardH - 16;

    if (left + cardW + pad > window.innerWidth) {
      left = clientX - cardW - 18;
    }
    if (left < pad) left = pad;

    if (top < pad) {
      top = clientY + 22;
    }
    if (top + cardH + pad > window.innerHeight) {
      top = Math.max(pad, window.innerHeight - cardH - pad);
    }

    dom.hoverCard.style.left = `${left}px`;
    dom.hoverCard.style.top = `${top}px`;
  }

  function hideHoverCard() {
    dom.hoverCard.hidden = true;
  }

  /* ========================================================================
     SECONDARY VIEW: ACCESSIBLE CHRONOLOGICAL ERA LEDGER
     ======================================================================== */
  function renderLedger() {
    clearEl(dom.ledgerContainer);
    ledgerRowById.clear();

    const frag = document.createDocumentFragment();
    let blockIndex = 0;

    for (const era of state.data.eras) {
      const eraItems = state.filteredEntries.filter((e) => e.eraId === era.id);
      if (eraItems.length === 0) continue;

      const section = document.createElement('section');
      // Defer rendering of off-screen era blocks beyond the first two per Modern Web Guidance
      section.className = `ledger-era-block${blockIndex >= 2 ? ' is-deferred' : ''}`;
      section.id = `ledger-era-${era.id}`;
      section.style.setProperty('--era-color', era.color);

      const head = document.createElement('div');
      head.className = 'ledger-era-head';

      const h2 = document.createElement('h2');
      h2.textContent = era.name;

      const range = document.createElement('span');
      range.className = 'ledger-era-range';
      range.textContent = `${era.imperialRange} · ${eraItems.length} ${eraItems.length === 1 ? 'chronicle' : 'chronicles'}`;

      head.append(h2, range);

      const desc = document.createElement('p');
      desc.className = 'ledger-era-summary';
      desc.textContent = era.summary;

      const tableWrap = document.createElement('div');
      tableWrap.className = 'ledger-table-wrap';

      const table = document.createElement('table');
      table.className = 'ledger-table';

      const caption = document.createElement('caption');
      caption.className = 'visually-hidden';
      caption.textContent = `Chronological Warhammer 40,000 works in ${era.name}`;
      table.appendChild(caption);

      const thead = document.createElement('thead');
      const hr = document.createElement('tr');
      for (const colName of ['In-Game Date', 'Title', 'Series', 'Medium', 'Author(s)', 'Released']) {
        const th = document.createElement('th');
        th.scope = 'col';
        th.textContent = colName;
        hr.appendChild(th);
      }
      thead.appendChild(hr);
      table.appendChild(thead);

      const tbody = document.createElement('tbody');
      for (const item of eraItems) {
        const tr = document.createElement('tr');
        tr.className = 'ledger-row';

        tr.addEventListener('pointerenter', () => setHoverEntry(item.id, 0, 0));
        tr.addEventListener('pointerleave', () => {
          if (state.hoveredEntryId === item.id) clearHoverEntry();
        });

        // Date
        const tdDate = document.createElement('td');
        tdDate.className = 'mono-cell';
        tdDate.textContent = item.inGameTime.display;

        // Title + Compilation note(s)
        const tdTitle = document.createElement('td');
        const titleBtn = document.createElement('button');
        titleBtn.type = 'button';
        titleBtn.className = 'ledger-title-btn';
        titleBtn.textContent = item.title;
        titleBtn.addEventListener('click', () => openEntryDialog(item.id));
        titleBtn.addEventListener('focus', () => setHoverEntry(item.id, 0, 0));
        titleBtn.addEventListener('blur', () => {
          if (state.hoveredEntryId === item.id) clearHoverEntry();
        });
        tdTitle.appendChild(titleBtn);

        if (item.containedIn.length > 0) {
          const compNote = document.createElement('span');
          compNote.className = 'ledger-comp-note';
          const prefix = item.standaloneRelease ? 'Standalone + In: ' : 'Compiled in: ';
          compNote.textContent = `${prefix}${item.containedIn.map((c) => c.title).join(' · ')}`;
          tdTitle.appendChild(compNote);
        }

        // Series
        const tdSeries = document.createElement('td');
        tdSeries.textContent = item.series || 'Standalone';

        // Medium(s)
        const tdMed = document.createElement('td');
        const medGroup = document.createElement('div');
        medGroup.className = 'ledger-medium-group';
        for (const mName of item.mediums) {
          const med = mediumInfo(mName);
          const medPill = document.createElement('span');
          medPill.className = 'medium-pill-inline';
          medPill.style.setProperty('--med-color', med.color);
          medPill.textContent = mName;
          medGroup.appendChild(medPill);
        }
        tdMed.appendChild(medGroup);

        // Authors
        const tdAuth = document.createElement('td');
        tdAuth.textContent = item.authors.join(', ');

        // Release
        const tdRel = document.createElement('td');
        tdRel.className = 'mono-cell';
        tdRel.textContent = formatReleaseDate(item.releaseDate);

        tr.append(tdDate, tdTitle, tdSeries, tdMed, tdAuth, tdRel);
        tbody.appendChild(tr);
        ledgerRowById.set(item.id, tr);
      }

      table.appendChild(tbody);
      tableWrap.appendChild(table);
      section.append(head, desc, tableWrap);
      frag.appendChild(section);
      blockIndex++;
    }

    dom.ledgerContainer.appendChild(frag);
  }

  /* ========================================================================
     NATIVE MODAL DIALOG (DOSSIER)
     ======================================================================== */
  function openEntryDialog(entryId) {
    const item = state.entriesById.get(entryId);
    if (!item) return;

    hideHoverCard();
    state.activeDialogEntryId = entryId;

    const era = state.erasById.get(item.eraId);

    dom.dossierEra.textContent = era ? era.name : item.eraId;
    dom.dossierEra.style.borderColor = era?.color || 'var(--gold-imperial)';

    clearEl(dom.dossierMediums);
    for (const mName of item.mediums) {
      const med = mediumInfo(mName);
      const tag = document.createElement('span');
      tag.className = 'dossier-medium-tag';
      tag.textContent = mName;
      tag.style.color = med.color;
      tag.style.borderColor = med.color;
      dom.dossierMediums.appendChild(tag);
    }
    if (item.standaloneRelease && item.containedIn.length > 0) {
      const statusTag = document.createElement('span');
      statusTag.className = 'dossier-release-tag';
      statusTag.textContent = 'Standalone + Compiled';
      dom.dossierMediums.appendChild(statusTag);
    }

    dom.dossierTitle.textContent = item.title;
    dom.dossierSeriesSubtitle.textContent = item.series
      ? `Series: ${item.series}${item.seriesOrder != null ? ` (Publication #${item.seriesOrder})` : ''}`
      : 'Standalone Warhammer 40,000 Chronicle';

    // Facts grid
    clearEl(dom.dossierFacts);
    const facts = [
      ['In-Game Time', `${item.inGameTime.display}${item.inGameTime.isApproximate ? ' (Approx.)' : ''}`],
      ['Real-World Release', formatReleaseDate(item.releaseDate)],
      ['Author(s) / Creator', item.authors.join(', ')],
      [item.mediums.length > 1 ? 'Mediums' : 'Medium', item.mediums.join(' / ')],
      ['Release Format', releaseStatusLabel(item)]
    ];
    for (const [label, value] of facts) {
      const wrap = document.createElement('div');
      wrap.className = 'dossier-fact';
      const dt = document.createElement('dt');
      dt.textContent = label;
      const dd = document.createElement('dd');
      dd.textContent = value;
      wrap.append(dt, dd);
      dom.dossierFacts.appendChild(wrap);
    }

    // Compilation banner (if contained in 1+ anthologies/omnibuses/collections)
    if (item.containedIn.length > 0) {
      dom.dossierCompilationBanner.hidden = false;
      clearEl(dom.dossierCompilationBanner);

      const heading = document.createElement('div');
      heading.className = 'dossier-comp-heading';
      const strong = document.createElement('strong');
      if (item.standaloneRelease) {
        strong.textContent =
          item.containedIn.length === 1
            ? 'Standalone Release — Also Compiled In:'
            : `Standalone Release — Also Compiled In ${item.containedIn.length} Books / Collections:`;
      } else {
        strong.textContent =
          item.containedIn.length === 1
            ? 'Unpacked from Compilation:'
            : `Compiled Across ${item.containedIn.length} Books / Collections:`;
      }
      heading.appendChild(strong);

      const ul = document.createElement('ul');
      ul.className = 'dossier-comp-list';
      ul.setAttribute('role', 'list');

      for (const cRef of item.containedIn) {
        const compMeta = state.compilationsById.get(cRef.compilationId);
        const siblingCount = state.data.entries.filter(
          (e) => e.id !== item.id && e.containedIn.some((x) => x.compilationId === cRef.compilationId)
        ).length;

        const li = document.createElement('li');
        li.className = 'dossier-comp-item';

        const titleEl = document.createElement('span');
        titleEl.className = 'dossier-comp-title';
        titleEl.textContent = cRef.title;

        const metaEl = document.createElement('span');
        metaEl.className = 'dossier-comp-meta';
        const compType = compMeta?.medium || 'Compilation';
        metaEl.textContent = `${compType} · Published ${formatReleaseDate(cRef.releaseDate)}${
          siblingCount > 0 ? ` · ${siblingCount} other plotted ${siblingCount === 1 ? 'entry' : 'entries'}` : ''
        }`;

        li.append(titleEl, metaEl);
        ul.appendChild(li);
      }

      dom.dossierCompilationBanner.append(heading, ul);
    } else {
      dom.dossierCompilationBanner.hidden = true;
    }

    dom.dossierSummary.textContent = item.summary;
    dom.dossierTimeNotes.textContent = item.inGameTime.notes ? `Chronology note: ${item.inGameTime.notes}` : '';

    // Factions
    clearEl(dom.dossierFactions);
    if (item.factions && item.factions.length > 0) {
      dom.dossierFactionsSection.hidden = false;
      for (const f of item.factions) {
        const li = document.createElement('li');
        li.className = 'faction-tag';
        li.textContent = f;
        dom.dossierFactions.appendChild(li);
      }
    } else {
      dom.dossierFactionsSection.hidden = true;
    }

    // Series chronological sequence
    if (item.seriesId) {
      const seriesEntries = state.data.entries.filter((e) => e.seriesId === item.seriesId);
      dom.dossierSeriesSection.hidden = false;
      dom.dossierSeriesHeading.textContent = `${item.series} — Chronological Order (${seriesEntries.length} Entries)`;

      const isPinned = state.pinnedSeriesId === item.seriesId;
      dom.dossierPinSeriesBtn.textContent = isPinned ? 'Unpin Series' : 'Pin Series on Timeline';
      dom.dossierPinSeriesBtn.onclick = () => {
        togglePinSeries(item.seriesId);
        dom.dossierPinSeriesBtn.textContent = state.pinnedSeriesId === item.seriesId ? 'Unpin Series' : 'Pin Series on Timeline';
      };

      clearEl(dom.dossierSeriesList);
      seriesEntries.forEach((se, idx) => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `series-thread-item-btn${se.id === item.id ? ' is-current' : ''}`;

        const left = document.createElement('span');
        const compTag =
          se.containedIn.length > 0
            ? se.standaloneRelease
              ? ' [Standalone + Compiled]'
              : ' [Compiled]'
            : '';
        left.textContent = `${idx + 1}. ${se.title}${compTag}`;

        const right = document.createElement('span');
        right.className = 'series-thread-date';
        right.textContent = `${compactDate(se.inGameTime.display)} · ${formatMediumsList(se)}`;

        btn.append(left, right);
        btn.addEventListener('click', () => openEntryDialog(se.id));
        li.appendChild(btn);
        dom.dossierSeriesList.appendChild(li);
      });
    } else {
      dom.dossierSeriesSection.hidden = true;
    }

    dom.dossierLocateBtn.onclick = () => {
      dom.dialog.close();
      locateEntryOnTimeline(item.id);
    };

    if (!dom.dialog.open) {
      dom.dialog.showModal();
    }
  }

  /* ========================================================================
     NAVIGATION & TIMELINE INTERACTIONS
     ======================================================================== */
  function jumpToEra(eraId) {
    if (state.viewMode === 'timeline') {
      const b = state.eraBounds.get(eraId);
      if (!b) {
        // Era filtered out — reset era filter and jump
        state.filters.eraId = 'all';
        dom.eraFilter.value = 'all';
        applyFiltersAndRender();
      }
      const bounds = state.eraBounds.get(eraId);
      if (bounds) {
        dom.timelineViewport.scrollTo({
          left: Math.max(0, bounds.left - 32),
          behavior: 'smooth'
        });
      }
    } else {
      const el = document.getElementById(`ledger-era-${eraId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function locateEntryOnTimeline(entryId) {
    if (state.viewMode !== 'timeline') {
      setViewMode('timeline');
    }
    const pos = state.nodeLayout.get(entryId);
    if (!pos) return;
    const targetScroll = Math.max(0, pos.x - dom.timelineViewport.clientWidth / 2);
    dom.timelineViewport.scrollTo({ left: targetScroll, behavior: 'smooth' });
    const item = state.entriesById.get(entryId);
    if (item?.seriesId) {
      state.pinnedSeriesId = item.seriesId;
      dom.unpinSeriesBtn.hidden = false;
      const s = state.seriesById.get(item.seriesId);
      dom.unpinSeriesBtn.textContent = `Unpin: ${s ? s.name : 'Series'}`;
    }
    setHoverEntry(entryId, window.innerWidth / 2, 220);
    setTimeout(() => {
      const nodeEl = nodeElementsById.get(entryId);
      nodeEl?.querySelector('.node-btn')?.focus();
    }, 300);
  }

  function setViewMode(mode) {
    state.viewMode = mode;
    const isTimeline = mode === 'timeline';
    dom.viewTimelineBtn.classList.toggle('is-active', isTimeline);
    dom.viewTimelineBtn.setAttribute('aria-pressed', String(isTimeline));
    dom.viewLedgerBtn.classList.toggle('is-active', !isTimeline);
    dom.viewLedgerBtn.setAttribute('aria-pressed', String(!isTimeline));
    dom.zoomSelect.closest('.zoom-control').hidden = !isTimeline;
    hideHoverCard();
    applyFiltersAndRender();
  }

  function setupTimelinePanAndMinimap() {
    const vp = dom.timelineViewport;

    // Horizontal drag-to-pan (ignore clicks on interactive node buttons)
    let isDragging = false;
    let startX = 0;
    let startScroll = 0;

    vp.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('.node-btn')) return;
      isDragging = true;
      startX = e.clientX;
      startScroll = vp.scrollLeft;
      vp.classList.add('is-dragging');
      vp.setPointerCapture(e.pointerId);
    });

    vp.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      vp.scrollLeft = startScroll - dx;
    });

    const endDrag = () => {
      if (!isDragging) return;
      isDragging = false;
      vp.classList.remove('is-dragging');
    };
    vp.addEventListener('pointerup', endDrag);
    vp.addEventListener('pointercancel', endDrag);

    // Mouse wheel translates vertical wheel into horizontal timeline scroll
    vp.addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          vp.scrollLeft += e.deltaY * 1.15;
        }
      },
      { passive: false }
    );

    // Keyboard panning when timeline viewport is focused
    vp.addEventListener('keydown', (e) => {
      if (e.target !== vp) return;
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        vp.scrollBy({ left: 260, behavior: 'smooth' });
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        vp.scrollBy({ left: -260, behavior: 'smooth' });
      }
    });

    vp.addEventListener('scroll', () => {
      updateMinimapViewportBox();
      hideHoverCard();
    });

    // Interactive Minimap scrubbing
    let scrubbing = false;
    const scrubToClientX = (clientX) => {
      const rect = dom.minimapTrack.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      vp.scrollLeft = ratio * state.stageWidth - vp.clientWidth / 2;
    };

    dom.minimapTrack.addEventListener('pointerdown', (e) => {
      scrubbing = true;
      dom.minimapTrack.setPointerCapture(e.pointerId);
      scrubToClientX(e.clientX);
    });
    dom.minimapTrack.addEventListener('pointermove', (e) => {
      if (scrubbing) scrubToClientX(e.clientX);
    });
    dom.minimapTrack.addEventListener('pointerup', () => {
      scrubbing = false;
    });
    dom.minimapTrack.addEventListener('pointercancel', () => {
      scrubbing = false;
    });

    window.addEventListener('resize', () => {
      if (state.viewMode === 'timeline' && state.filteredEntries.length > 0) {
        updateMinimapViewportBox();
      }
    });
  }

  function setupDialogFallbacks() {
    dom.dossierCloseTop.addEventListener('click', () => dom.dialog.close());

    // Reset returnValue on close per Modern Web Guidance
    dom.dialog.addEventListener('close', () => {
      dom.dialog.returnValue = '';
      state.activeDialogEntryId = null;
    });

    // MANDATORY fallback for browsers without native <dialog closedby="any">
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e, dialog) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      dom.dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, dom.dialog);
      });
      dom.dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dom.dialog)) {
          dom.dialog.close();
        }
      });
    }
  }

  function setupControls() {
    let searchTimer = null;
    dom.searchInput.addEventListener('input', () => {
      dom.clearSearchBtn.hidden = !dom.searchInput.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.filters.search = dom.searchInput.value;
        applyFiltersAndRender();
      }, 120);
    });

    dom.clearSearchBtn.addEventListener('click', () => {
      dom.searchInput.value = '';
      dom.clearSearchBtn.hidden = true;
      state.filters.search = '';
      applyFiltersAndRender();
      dom.searchInput.focus();
    });

    dom.eraFilter.addEventListener('change', () => {
      state.filters.eraId = dom.eraFilter.value;
      applyFiltersAndRender();
      if (state.viewMode === 'timeline') dom.timelineViewport.scrollLeft = 0;
    });

    dom.seriesFilter.addEventListener('change', () => {
      state.filters.seriesId = dom.seriesFilter.value;
      applyFiltersAndRender();
      if (state.viewMode === 'timeline') dom.timelineViewport.scrollLeft = 0;
    });

    dom.compilationFilter.addEventListener('change', () => {
      state.filters.compilationId = dom.compilationFilter.value;
      applyFiltersAndRender();
      if (state.viewMode === 'timeline') dom.timelineViewport.scrollLeft = 0;
    });

    dom.zoomSelect.addEventListener('change', () => {
      state.density = dom.zoomSelect.value;
      if (state.viewMode === 'timeline') {
        renderTimeline();
        refreshHighlights();
      }
    });

    dom.viewTimelineBtn.addEventListener('click', () => setViewMode('timeline'));
    dom.viewLedgerBtn.addEventListener('click', () => setViewMode('ledger'));

    dom.unpinSeriesBtn.addEventListener('click', () => {
      if (state.pinnedSeriesId) togglePinSeries(state.pinnedSeriesId);
    });

    const resetAll = () => {
      state.filters.search = '';
      state.filters.eraId = 'all';
      state.filters.seriesId = 'all';
      state.filters.compilationId = 'all';
      state.filters.mediums.clear();
      state.pinnedSeriesId = null;
      dom.searchInput.value = '';
      dom.clearSearchBtn.hidden = true;
      dom.eraFilter.value = 'all';
      dom.seriesFilter.value = 'all';
      dom.compilationFilter.value = 'all';
      dom.unpinSeriesBtn.hidden = true;
      for (const chip of dom.mediumChips.querySelectorAll('.medium-chip')) {
        chip.setAttribute('aria-pressed', 'false');
      }
      applyFiltersAndRender();
    };

    dom.resetFiltersBtn.addEventListener('click', resetAll);
    dom.emptyResetBtn.addEventListener('click', resetAll);

    // Local JSON File Uploader (allows editing wh40k-lore.json and reloading directly on file://)
    dom.jsonFileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          loadDataset(parsed, `LOADED: ${file.name.toUpperCase()}`);
          announce(`Loaded ${parsed.entries.length} entries from ${file.name}.`);
        } catch (err) {
          alert(`Unable to parse JSON archive:\n${err.message}`);
        } finally {
          dom.jsonFileInput.value = '';
        }
      };
      reader.readAsText(file);
    });
  }

  /* ========================================================================
     BOOTSTRAP (LOCAL FILE:// FIRST, HTTP FETCH FALLBACK)
     ======================================================================== */
  async function init() {
    setupControls();
    setupTimelinePanAndMinimap();
    setupDialogFallbacks();

    const isLocalFile = window.location.protocol === 'file:';
    if (window.WH40K_LORE_DATA && Array.isArray(window.WH40K_LORE_DATA.entries)) {
      loadDataset(window.WH40K_LORE_DATA, isLocalFile ? 'LOCAL COGITATOR' : 'COGITATOR ONLINE');
      return;
    }

    try {
      const resp = await fetch('./wh40k-lore.json');
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = await resp.json();
      loadDataset(json, 'JSON ARCHIVE');
    } catch (err) {
      dom.sourceLabel.textContent = 'DATA MISSING';
      dom.emptyState.hidden = false;
      dom.emptyState.querySelector('h2').textContent = 'Archive Data Not Loaded';
      dom.emptyState.querySelector('p').textContent =
        'Use the "Load JSON" button above to select wh40k-lore.json, or ensure wh40k-lore-data.js is in the same folder.';
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
