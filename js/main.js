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
        toggleBtn.setAttribute('title', collapsed ? 'Expand' : 'Collapse');
        toggleBtn.querySelector('svg').innerHTML = collapsed
            ? '<path d="M13 17l5-5-5-5M6 17l5-5-5-5" />'
            : '<path d="M11 17l-5-5 5-5M18 17l-5-5 5-5" />';
    }

    /* ── Icons by engine type ── */
    const getIcon = (type) => {
        const t = (type || '').toLowerCase();
        if (t.includes('radial')) // hub + spokes
            return svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>');
        if (t.includes('w')) // four banks
            return svg('<path d="M3 21l3-12M9 21L8 7M15 21l1-14M21 21l-3-12M12 21V5"/>');
        if (t.includes('external')) // flame
            return svg('<path d="M12 2c1 4 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 2 2 2 0-1-2-1-4 0-5z"/>');
        // generic piston block
        return svg('<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h18M9 3v18M15 3v18"/>');
    };
    function svg(inner) {
        return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">${inner}</svg>`;
    }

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
            <span class="item-icon">${getIcon(engine.type)}</span>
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
    function loadEngine(engine) {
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
        engineFrame.src = `${engine.path}?t=${Date.now()}`;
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
        loader.classList.add('hidden');
        engineFrame.classList.add('ready');
    });
    engineFrame.addEventListener('error', () => {
        loader.classList.add('hidden');
        errorOverlay.classList.remove('hidden');
    });
    document.getElementById('retry-btn').addEventListener('click', () => {
        if (activeEngine) loadEngine(activeEngine);
    });
    document.getElementById('reload-btn').addEventListener('click', () => {
        if (activeEngine) loadEngine(activeEngine);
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
