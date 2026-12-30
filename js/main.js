document.addEventListener('DOMContentLoaded', () => {
    const sidebar = document.getElementById('sidebar');
    const toggleBtn = document.getElementById('toggle-btn');
    const engineList = document.getElementById('engine-list');
    const engineFrame = document.getElementById('engine-frame');
    const searchInput = document.getElementById('engine-search');
    const loader = document.getElementById('frame-loader');
    const errorOverlay = document.getElementById('frame-error');

    const engines = window.AVAILABLE_ENGINES || [];
    let activeEngine = null;
    let startupTimer = 0;
    let failureTimer = 0;

    /* ── Sidebar collapse ── */
    let isCollapsed = localStorage.getItem('leftRailCollapsed') === 'true';
    applyCollapsed(isCollapsed);

    toggleBtn.addEventListener('click', () => {
        isCollapsed = !isCollapsed;
        applyCollapsed(isCollapsed);
        localStorage.setItem('leftRailCollapsed', isCollapsed);
    });

    function applyCollapsed(collapsed) {
        sidebar.classList.toggle('collapsed', collapsed);
        toggleBtn.setAttribute('aria-label', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
        toggleBtn.setAttribute('title', collapsed ? 'Expand sidebar' : 'Collapse sidebar');
        toggleBtn.setAttribute('aria-expanded', String(!collapsed));
    }

    /* ── Cylinder-count badge per engine ── */
    const getBadge = (engine) => {
        if (engine.badge) return engine.badge;            // explicit override wins
        const id = (engine.id || '').toLowerCase();
        const map = { v8: 'V8', i6: 'I6', inline6: 'I6', v12: 'V12', radial9: 'R9', w16: 'W16', stirling: 'STR', steam: 'STM' };
        if (map[id]) return map[id];
        const m = (engine.name || '').match(/([VIWR])\s?-?\s?(\d{1,2})/i);
        return m ? (m[1] + m[2]).toUpperCase() : '·';
    };

    if (!engines.length) {
        engineList.innerHTML = '<li class="empty-msg">No engines found.</li>';
        return;
    }

    /* ── Build list ── */
    engines.forEach((engine) => {
        const li = document.createElement('li');
        li.className = 'engine-item';
        li.setAttribute('role', 'button');
        li.setAttribute('tabindex', '0');
        li.setAttribute('title', engine.name);
        li.dataset.id = engine.id;
        li.dataset.search = (engine.name + ' ' + engine.type + ' ' + engine.description).toLowerCase();

        li.innerHTML = `
            <span class="item-badge">${getBadge(engine)}</span>
            <span class="engine-meta">
                <span class="engine-name">${engine.name}</span>
                <span class="engine-sub">${engine.type}</span>
            </span>
            <span class="item-status" aria-label="ready"></span>
        `;

        const load = () => loadEngine(engine);
        li.addEventListener('click', load);
        li.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); load(); }
        });
        engineList.appendChild(li);
    });

    /* ── Search filter ── */
    searchInput.addEventListener('input', () => {
        const q = searchInput.value.trim().toLowerCase();
        let visible = 0;
        engineList.querySelectorAll('.engine-item').forEach(li => {
            const match = !q || li.dataset.search.includes(q);
            li.classList.toggle('hidden', !match);
            if (match) visible++;
        });
        let empty = engineList.querySelector('.empty-msg');
        if (!visible) {
            if (!empty) {
                empty = document.createElement('li');
                empty.className = 'empty-msg';
                engineList.appendChild(empty);
            }
            empty.textContent = `NO MATCH FOR "${q.toUpperCase()}"`;
        } else if (empty) {
            empty.remove();
        }
    });

    /* ── Load an engine ── */
    function loadEngine(engine, forceReload = false) {
        clearTimeout(startupTimer);
        clearTimeout(failureTimer);
        activeEngine = engine;

        engineList.querySelectorAll('.engine-item').forEach(item => {
            const on = item.dataset.id === engine.id;
            item.classList.toggle('active', on);
            const dot = item.querySelector('.item-status');
            dot.classList.toggle('active', on);
        });

        const label = document.getElementById('active-engine-label');
        if (label) label.textContent = engine.name.toUpperCase().replace(/ /g, '_');

        renderSpecPanel(engine);

        errorOverlay.classList.add('hidden');
        loader.classList.remove('hidden');
        engineFrame.classList.remove('ready');
        // Keep the iframe document cacheable. Repeated engine visits can reuse its
        // module graph and Three.js resources instead of downloading them again.
        if (forceReload || engineFrame.dataset.enginePath !== engine.path) {
            engineFrame.dataset.enginePath = engine.path;
            engineFrame.src = forceReload ? `${engine.path}?reload=${Date.now()}` : `${engine.path}?v=4`;
            // Reveal the iframe document promptly so its own initialization message
            // is visible while module imports and WebGL setup finish.
            startupTimer = setTimeout(() => {
                if (activeEngine !== engine) return;
                loader.classList.add('hidden');
                engineFrame.classList.add('ready');
            }, 900);
            failureTimer = setTimeout(() => {
                if (activeEngine !== engine) return;
                loader.classList.add('hidden');
                errorOverlay.classList.remove('hidden');
            }, 25000);
        } else {
            // Reload stays an explicit action; selecting the active engine is instant.
            loader.classList.add('hidden');
            engineFrame.classList.add('ready');
        }
    }

    function renderSpecPanel(engine) {
        document.getElementById('spec-name').textContent = engine.name;
        document.getElementById('spec-type').textContent = engine.type;
        document.getElementById('spec-desc').textContent = engine.description || '';
        const table = document.getElementById('spec-table');
        table.innerHTML = '';
        Object.entries(engine.specs || {}).forEach(([k, v]) => {
            const dt = document.createElement('dt'); dt.textContent = k;
            const dd = document.createElement('dd'); dd.textContent = v;
            table.appendChild(dt); table.appendChild(dd);
        });
    }

    /* ── Iframe load / error states ── */
    engineFrame.addEventListener('load', () => {
        // src='' also fires load; ignore until a real engine is set.
        if (!activeEngine) return;
        clearTimeout(startupTimer);
        clearTimeout(failureTimer);
        loader.classList.add('hidden');
        engineFrame.classList.add('ready');
    });
    engineFrame.addEventListener('error', () => {
        loader.classList.add('hidden');
        errorOverlay.classList.remove('hidden');
    });
    document.getElementById('retry-btn').addEventListener('click', () => {
        if (activeEngine) loadEngine(activeEngine, true);
    });
    document.getElementById('reload-btn').addEventListener('click', () => {
        if (activeEngine) loadEngine(activeEngine, true);
    });

    /* ── Fullscreen viewport ── */
    document.getElementById('fs-btn').addEventListener('click', () => {
        const vp = document.getElementById('viewport');
        if (!document.fullscreenElement) vp.requestFullscreen?.();
        else document.exitFullscreen?.();
    });

    /* ── Clocks ── */
    const sClock = document.getElementById('clock-sidebar');
    const mClock = document.getElementById('clock-main');
    function tick() {
        const t = new Date().toLocaleTimeString();
        if (sClock) sClock.textContent = t;
        if (mClock) mClock.textContent = t;
    }
    setInterval(tick, 1000); tick();

    /* ── Boot: load first engine ── */
    loadEngine(engines[0]);
});
