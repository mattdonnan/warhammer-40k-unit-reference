(function () {
    const STORAGE_KEY = 'warhammer40kUnitReference.v1';
    const DATA_VERSION = 1;

    const PHASES = [
        { id: 'all', label: 'All' },
        { id: 'command', label: 'Command' },
        { id: 'movement', label: 'Movement' },
        { id: 'shooting', label: 'Shooting' },
        { id: 'charge', label: 'Charge' },
        { id: 'fight', label: 'Fight' },
        { id: 'battleshock', label: 'Battle-shock' },
        { id: 'deployment', label: 'Deployment' },
        { id: 'stratagem', label: 'Stratagem' },
        { id: 'aura', label: 'Aura' },
        { id: 'defense', label: 'Defense' },
        { id: 'once', label: 'Once-per-game' }
    ];

    const ROLE_HEADERS = new Set([
        'CHARACTERS',
        'EPIC HEROES',
        'BATTLELINE',
        'DEDICATED TRANSPORTS',
        'OTHER DATASHEETS',
        'ALLIED UNITS',
        'FORTIFICATIONS',
        'FLYERS',
        'LEGENDS',
        'UNITS'
    ]);

    const PROFILE_FIELDS = [
        { key: 'move', label: 'Move', placeholder: '6"' },
        { key: 'toughness', label: 'Toughness', placeholder: '4' },
        { key: 'save', label: 'Save', placeholder: '3+' },
        { key: 'invulnerableSave', label: 'Invuln', placeholder: '4+' },
        { key: 'wounds', label: 'Wounds', placeholder: '2' },
        { key: 'leadership', label: 'Leadership', placeholder: '6+' },
        { key: 'objectiveControl', label: 'OC', placeholder: '2' }
    ];

    const WEAPON_FIELDS = [
        { key: 'name', label: 'Weapon', placeholder: 'Bolt rifle' },
        { key: 'range', label: 'Range', placeholder: '24"' },
        { key: 'attacks', label: 'A', placeholder: '2' },
        { key: 'skill', label: 'BS/WS', placeholder: '3+' },
        { key: 'strength', label: 'S', placeholder: '4' },
        { key: 'ap', label: 'AP', placeholder: '-1' },
        { key: 'damage', label: 'D', placeholder: '1' },
        { key: 'abilities', label: 'Abilities', placeholder: 'Assault, Heavy, Dev Wounds' }
    ];

    const els = {};
    let appState = blankState();
    let activePhase = 'all';
    let searchTerm = '';
    const expandedUnits = new Set();

    function uid(prefix) {
        return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    }

    function blankState() {
        return {
            version: DATA_VERSION,
            activeArmyId: null,
            armies: []
        };
    }

    function createArmy(seed = {}) {
        return normalizeArmy({
            id: seed.id || uid('army'),
            name: seed.name || 'Untitled list',
            faction: seed.faction || '',
            detachment: seed.detachment || '',
            source: seed.source || 'manual',
            units: seed.units || [],
            importNotes: seed.importNotes || []
        });
    }

    function createUnit(seed = {}) {
        return normalizeUnit({
            id: seed.id || uid('unit'),
            name: seed.name || 'New unit',
            modelCount: seed.modelCount || '',
            points: seed.points || '',
            role: seed.role || '',
            profile: seed.profile || {},
            keywords: seed.keywords || [],
            wargear: seed.wargear || [],
            weapons: seed.weapons || [],
            reminders: seed.reminders || [],
            notes: seed.notes || '',
            importNotes: seed.importNotes || []
        });
    }

    function createWeaponProfile(seed = {}) {
        return normalizeWeaponProfile({
            id: seed.id || uid('weapon'),
            name: seed.name || '',
            range: seed.range || '',
            attacks: seed.attacks || '',
            skill: seed.skill || '',
            strength: seed.strength || '',
            ap: seed.ap || '',
            damage: seed.damage || '',
            abilities: seed.abilities || ''
        });
    }

    function createReminder(seed = {}) {
        return normalizeReminder({
            id: seed.id || uid('reminder'),
            title: seed.title || '',
            text: seed.text || '',
            phaseTags: seed.phaseTags || [],
            timing: seed.timing || '',
            oncePerGame: Boolean(seed.oncePerGame),
            used: Boolean(seed.used)
        });
    }

    function normalizeState(raw) {
        const state = blankState();
        if (!raw || typeof raw !== 'object') {
            return state;
        }

        const sourceArmies = Array.isArray(raw.armies)
            ? raw.armies
            : Array.isArray(raw.units)
                ? [raw]
                : [];

        state.armies = sourceArmies.map(normalizeArmy);
        const activeExists = state.armies.some(army => army.id === raw.activeArmyId);
        state.activeArmyId = activeExists ? raw.activeArmyId : state.armies[0]?.id || null;
        return state;
    }

    function normalizeArmy(raw) {
        const army = {
            id: raw.id || uid('army'),
            name: stringValue(raw.name) || 'Untitled list',
            faction: stringValue(raw.faction),
            detachment: stringValue(raw.detachment),
            source: stringValue(raw.source) || 'manual',
            units: Array.isArray(raw.units) ? raw.units.map(normalizeUnit) : [],
            importNotes: normalizeStringArray(raw.importNotes)
        };
        return army;
    }

    function normalizeUnit(raw) {
        return {
            id: raw.id || uid('unit'),
            name: stringValue(raw.name) || 'New unit',
            modelCount: stringValue(raw.modelCount),
            points: stringValue(raw.points),
            role: stringValue(raw.role),
            profile: normalizeUnitProfile(raw.profile),
            keywords: normalizeStringArray(raw.keywords),
            wargear: normalizeStringArray(raw.wargear),
            weapons: Array.isArray(raw.weapons) ? raw.weapons.map(normalizeWeaponProfile) : [],
            reminders: Array.isArray(raw.reminders) ? raw.reminders.map(normalizeReminder) : [],
            notes: stringValue(raw.notes),
            importNotes: normalizeStringArray(raw.importNotes)
        };
    }

    function normalizeUnitProfile(raw = {}) {
        const profile = {};
        PROFILE_FIELDS.forEach(field => {
            profile[field.key] = stringValue(raw?.[field.key]);
        });
        profile.notes = stringValue(raw?.notes);
        return profile;
    }

    function normalizeWeaponProfile(raw = {}) {
        const weapon = {
            id: raw.id || uid('weapon')
        };
        WEAPON_FIELDS.forEach(field => {
            weapon[field.key] = stringValue(raw?.[field.key]);
        });
        return weapon;
    }

    function normalizeReminder(raw) {
        const phaseIds = new Set(PHASES.map(phase => phase.id));
        const phaseTags = normalizeStringArray(raw.phaseTags)
            .map(tag => normalizePhaseId(tag))
            .filter(tag => phaseIds.has(tag) && tag !== 'all' && tag !== 'once');

        return {
            id: raw.id || uid('reminder'),
            title: stringValue(raw.title),
            text: stringValue(raw.text),
            phaseTags,
            timing: stringValue(raw.timing),
            oncePerGame: Boolean(raw.oncePerGame),
            used: Boolean(raw.used && raw.oncePerGame)
        };
    }

    function stringValue(value) {
        if (value === null || value === undefined) return '';
        return String(value);
    }

    function normalizeStringArray(value) {
        if (Array.isArray(value)) {
            return value.map(stringValue).map(item => item.trim()).filter(Boolean);
        }
        if (typeof value === 'string' && value.trim()) {
            return value.split(/\r?\n|,/).map(item => item.trim()).filter(Boolean);
        }
        return [];
    }

    function normalizePhaseId(value) {
        return stringValue(value).toLowerCase().replace(/[^a-z0-9]+/g, '');
    }

    function loadState() {
        if (typeof localStorage === 'undefined') {
            return blankState();
        }
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            return normalizeState(saved ? JSON.parse(saved) : null);
        } catch (error) {
            console.warn('Unable to load saved 40K reference data.', error);
            return blankState();
        }
    }

    function saveState() {
        if (typeof localStorage === 'undefined') {
            return;
        }
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
        } catch (error) {
            console.warn('Unable to save 40K reference data locally.', error);
        }
    }

    function getActiveArmy() {
        return appState.armies.find(army => army.id === appState.activeArmyId) || null;
    }

    function ensureArmy() {
        let army = getActiveArmy();
        if (!army) {
            army = createArmy({ name: 'New 40K list' });
            appState.armies.push(army);
            appState.activeArmyId = army.id;
            saveState();
        }
        return army;
    }

    function init() {
        cacheElements();
        appState = loadState();
        bindEvents();
        render();
    }

    function cacheElements() {
        [
            'armySelect',
            'newArmyBtn',
            'addUnitBtn',
            'deleteArmyBtn',
            'armyNameInput',
            'factionInput',
            'detachmentInput',
            'rosterText',
            'rosterFileInput',
            'importRosterBtn',
            'importStatus',
            'exportJsonBtn',
            'jsonFileInput',
            'clearLocalBtn',
            'backupStatus',
            'searchInput',
            'phaseTabs',
            'expandAllBtn',
            'collapseAllBtn',
            'resetFlagsBtn',
            'unitCount',
            'visibleCount',
            'usedCount',
            'armyImportNotes',
            'unitCards',
            'emptyStateTemplate'
        ].forEach(id => {
            els[id] = document.getElementById(id);
        });
    }

    function bindEvents() {
        els.newArmyBtn.addEventListener('click', () => {
            const army = createArmy({ name: `New 40K list ${appState.armies.length + 1}` });
            appState.armies.push(army);
            appState.activeArmyId = army.id;
            expandedUnits.clear();
            saveState();
            render();
        });

        els.addUnitBtn.addEventListener('click', () => {
            const army = ensureArmy();
            const unit = createUnit();
            army.units.push(unit);
            expandedUnits.add(unit.id);
            saveState();
            render();
        });

        els.deleteArmyBtn.addEventListener('click', () => {
            const army = getActiveArmy();
            if (!army) return;
            if (!confirm(`Delete "${army.name}" and all of its unit notes?`)) return;
            appState.armies = appState.armies.filter(item => item.id !== army.id);
            appState.activeArmyId = appState.armies[0]?.id || null;
            expandedUnits.clear();
            saveState();
            render();
        });

        els.armySelect.addEventListener('change', () => {
            appState.activeArmyId = els.armySelect.value || null;
            expandedUnits.clear();
            saveState();
            render();
        });

        els.armyNameInput.addEventListener('input', () => {
            const army = ensureArmy();
            army.name = els.armyNameInput.value;
            saveState();
            renderArmySelect();
        });

        els.factionInput.addEventListener('input', () => {
            ensureArmy().faction = els.factionInput.value;
            saveState();
        });

        els.detachmentInput.addEventListener('input', () => {
            ensureArmy().detachment = els.detachmentInput.value;
            saveState();
        });

        els.rosterFileInput.addEventListener('change', event => {
            const file = event.target.files?.[0];
            if (!file) return;
            readTextFile(file)
                .then(text => {
                    els.rosterText.value = text;
                    setStatus(els.importStatus, `Loaded ${file.name}.`);
                })
                .catch(() => setStatus(els.importStatus, 'Could not read that text file.', true));
        });

        els.importRosterBtn.addEventListener('click', () => {
            const text = els.rosterText.value.trim();
            if (!text) {
                setStatus(els.importStatus, 'Paste or load a NewRecruit text export first.', true);
                return;
            }
            const result = parseNewRecruitText(text);
            appState.armies.push(result.army);
            appState.activeArmyId = result.army.id;
            expandedUnits.clear();
            result.army.units.slice(0, 3).forEach(unit => expandedUnits.add(unit.id));
            saveState();
            render();
            setStatus(
                els.importStatus,
                `Imported ${result.army.units.length} units. ${result.diagnostics.preservedLines} lines preserved as import notes.`
            );
        });

        els.exportJsonBtn.addEventListener('click', exportJson);

        els.jsonFileInput.addEventListener('change', event => {
            const file = event.target.files?.[0];
            if (!file) return;
            readTextFile(file)
                .then(text => {
                    const parsed = JSON.parse(text);
                    const nextState = normalizeState(parsed);
                    if (nextState.armies.length === 0) {
                        throw new Error('No armies found in JSON.');
                    }
                    appState = nextState;
                    expandedUnits.clear();
                    saveState();
                    render();
                    setStatus(els.backupStatus, `Imported ${nextState.armies.length} saved lists from ${file.name}.`);
                    els.jsonFileInput.value = '';
                })
                .catch(() => setStatus(els.backupStatus, 'Could not import that JSON backup.', true));
        });

        els.clearLocalBtn.addEventListener('click', () => {
            if (!confirm('Clear all local 40K reference data in this browser?')) return;
            appState = blankState();
            expandedUnits.clear();
            saveState();
            render();
            setStatus(els.backupStatus, 'Local data cleared.');
        });

        els.searchInput.addEventListener('input', () => {
            searchTerm = els.searchInput.value.trim().toLowerCase();
            renderUnits();
            renderSummary();
        });

        els.phaseTabs.addEventListener('click', event => {
            const button = event.target.closest('button[data-phase]');
            if (!button) return;
            activePhase = button.dataset.phase;
            renderPhaseTabs();
            renderUnits();
            renderSummary();
        });

        els.expandAllBtn.addEventListener('click', () => {
            getFilteredUnits().forEach(unit => expandedUnits.add(unit.id));
            renderUnits();
        });

        els.collapseAllBtn.addEventListener('click', () => {
            expandedUnits.clear();
            renderUnits();
        });

        els.resetFlagsBtn.addEventListener('click', () => {
            const army = getActiveArmy();
            if (!army) return;
            army.units.forEach(unit => {
                unit.reminders.forEach(reminder => {
                    reminder.used = false;
                });
            });
            saveState();
            render();
        });

        els.unitCards.addEventListener('click', handleUnitCardClick);
        els.unitCards.addEventListener('input', handleUnitCardInput);
        els.unitCards.addEventListener('change', handleUnitCardChange);
    }

    function render() {
        renderArmySelect();
        renderArmyFields();
        renderPhaseTabs();
        renderArmyImportNotes();
        renderUnits();
        renderSummary();
    }

    function renderArmySelect() {
        const activeId = appState.activeArmyId || '';
        els.armySelect.innerHTML = appState.armies.length
            ? appState.armies.map(army => {
                const selected = army.id === activeId ? 'selected' : '';
                return `<option value="${escapeAttr(army.id)}" ${selected}>${escapeHtml(army.name || 'Untitled list')}</option>`;
            }).join('')
            : '<option value="">No lists yet</option>';
        els.armySelect.disabled = appState.armies.length === 0;
    }

    function renderArmyFields() {
        const army = getActiveArmy();
        const disabled = !army;
        els.armyNameInput.disabled = disabled;
        els.factionInput.disabled = disabled;
        els.detachmentInput.disabled = disabled;
        els.deleteArmyBtn.disabled = disabled;
        els.armyNameInput.value = army?.name || '';
        els.factionInput.value = army?.faction || '';
        els.detachmentInput.value = army?.detachment || '';
    }

    function renderPhaseTabs() {
        els.phaseTabs.innerHTML = PHASES.map(phase => {
            const active = phase.id === activePhase ? 'active' : '';
            const pressed = phase.id === activePhase ? 'true' : 'false';
            return `<button class="${active}" type="button" data-phase="${phase.id}" aria-pressed="${pressed}">${escapeHtml(phase.label)}</button>`;
        }).join('');
    }

    function renderArmyImportNotes() {
        const army = getActiveArmy();
        const notes = army?.importNotes || [];
        els.armyImportNotes.hidden = notes.length === 0;
        els.armyImportNotes.innerHTML = notes.length
            ? `<h2>Preserved import notes</h2><pre>${escapeHtml(notes.join('\n'))}</pre>`
            : '';
    }

    function renderUnits() {
        const army = getActiveArmy();
        els.unitCards.innerHTML = '';

        if (!army || army.units.length === 0) {
            els.unitCards.appendChild(els.emptyStateTemplate.content.cloneNode(true));
            return;
        }

        const filteredUnits = getFilteredUnits();
        if (filteredUnits.length === 0) {
            els.unitCards.innerHTML = `
                <article class="empty-state">
                    <h2>No matching units</h2>
                    <p>Adjust the search or phase filter to bring cards back into view.</p>
                </article>
            `;
            return;
        }

        els.unitCards.innerHTML = filteredUnits.map(renderUnitCard).join('');
    }

    function renderUnitCard(unit) {
        const expanded = expandedUnits.has(unit.id);
        const usedFlags = unit.reminders.filter(reminder => reminder.oncePerGame && reminder.used).length;
        const reminderCount = unit.reminders.length;
        const weaponCount = unit.weapons.length;
        const profileSummary = getProfileSummary(unit);
        const keywordText = unit.keywords.join(', ');
        const wargearText = unit.wargear.join('\n');
        const importNotesText = unit.importNotes.join('\n');
        const meta = [
            unit.role,
            unit.modelCount ? `${unit.modelCount} models` : '',
            unit.points ? `${unit.points} pts` : '',
            profileSummary
        ].filter(Boolean).join(' / ');

        return `
            <article class="unit-card ${expanded ? 'expanded' : ''}" data-unit-id="${escapeAttr(unit.id)}">
                <header class="unit-card-header">
                    <button class="toggle-card" type="button" data-action="toggle-unit" aria-expanded="${expanded}">
                        ${expanded ? 'Hide' : 'Details'}
                    </button>
                    <div class="unit-title-block">
                        <h2>${escapeHtml(unit.name)}</h2>
                        <p>${escapeHtml(meta || 'No role, model count, or points set')}</p>
                    </div>
                    <div class="unit-badges">
                        <span>${reminderCount} reminders</span>
                        <span>${weaponCount} weapons</span>
                        ${usedFlags ? `<span class="used">${usedFlags} used</span>` : ''}
                    </div>
                </header>
                ${expanded ? `
                    <div class="unit-card-body">
                        <div class="unit-edit-grid">
                            <label>
                                Unit name
                                <input data-field="unit-name" value="${escapeAttr(unit.name)}" autocomplete="off">
                            </label>
                            <label>
                                Role
                                <input data-field="unit-role" value="${escapeAttr(unit.role)}" autocomplete="off" placeholder="Battleline, Character, Vehicle">
                            </label>
                            <label>
                                Models
                                <input data-field="unit-models" value="${escapeAttr(unit.modelCount)}" inputmode="numeric" autocomplete="off">
                            </label>
                            <label>
                                Points
                                <input data-field="unit-points" value="${escapeAttr(unit.points)}" inputmode="numeric" autocomplete="off">
                            </label>
                        </div>

                        <label class="wide-field">
                            Keywords
                            <input data-field="unit-keywords" value="${escapeAttr(keywordText)}" autocomplete="off" placeholder="Infantry, Leader, Vehicle">
                        </label>

                        <section class="profile-sheet">
                            <div class="section-header">
                                <h3>Profile sheet</h3>
                            </div>
                            <div class="profile-grid">
                                ${renderProfileFields(unit)}
                            </div>
                            <label class="wide-field">
                                General info
                                <textarea data-field="profile-notes" placeholder="Defensive notes, leader/bodyguard details, transport capacity, aura ranges">${escapeHtml(unit.profile.notes)}</textarea>
                            </label>
                        </section>

                        <section class="weapon-sheet">
                            <div class="section-header">
                                <h3>Weapons</h3>
                                <button class="btn compact" type="button" data-action="add-weapon">Add weapon</button>
                            </div>
                            ${unit.weapons.length ? unit.weapons.map(renderWeaponProfile).join('') : `
                                <p class="muted">No weapon profiles yet. Add the weapons you want visible during the game.</p>
                            `}
                        </section>

                        <div class="two-column-fields">
                            <label>
                                Wargear
                                <textarea data-field="unit-wargear" spellcheck="false" placeholder="One weapon or option per line">${escapeHtml(wargearText)}</textarea>
                            </label>
                            <label>
                                Notes
                                <textarea data-field="unit-notes" placeholder="Personal reminders, positioning notes, combos">${escapeHtml(unit.notes)}</textarea>
                            </label>
                        </div>

                        ${importNotesText ? `
                            <details class="import-notes">
                                <summary>Imported lines preserved for review</summary>
                                <pre>${escapeHtml(importNotesText)}</pre>
                            </details>
                        ` : ''}

                        <section class="reminders">
                            <div class="section-header">
                                <h3>Reminders</h3>
                                <button class="btn compact" type="button" data-action="add-reminder">Add reminder</button>
                            </div>
                            ${unit.reminders.length ? unit.reminders.map(reminder => renderReminder(unit, reminder)).join('') : `
                                <p class="muted">No reminders yet. Add your own condensed notes for timing, abilities, stratagems, or once-per-game effects.</p>
                            `}
                        </section>

                        <div class="card-actions">
                            <button class="btn danger compact" type="button" data-action="delete-unit">Delete unit</button>
                        </div>
                    </div>
                ` : ''}
            </article>
        `;
    }

    function getProfileSummary(unit) {
        const parts = [];
        if (unit.profile.toughness) parts.push(`T${unit.profile.toughness}`);
        if (unit.profile.wounds) parts.push(`W${unit.profile.wounds}`);
        if (unit.profile.save) parts.push(`${unit.profile.save} Sv`);
        return parts.join(' ');
    }

    function renderProfileFields(unit) {
        return PROFILE_FIELDS.map(field => `
            <label>
                ${escapeHtml(field.label)}
                <input
                    data-field="profile-${escapeAttr(field.key)}"
                    value="${escapeAttr(unit.profile[field.key])}"
                    autocomplete="off"
                    placeholder="${escapeAttr(field.placeholder)}"
                >
            </label>
        `).join('');
    }

    function renderWeaponProfile(weapon) {
        const fields = WEAPON_FIELDS.map(field => {
            const className = field.key === 'name' || field.key === 'abilities' ? 'wide' : '';
            return `
                <label class="${className}">
                    ${escapeHtml(field.label)}
                    <input
                        data-field="weapon-${escapeAttr(field.key)}"
                        data-weapon-id="${escapeAttr(weapon.id)}"
                        value="${escapeAttr(weapon[field.key])}"
                        autocomplete="off"
                        placeholder="${escapeAttr(field.placeholder)}"
                    >
                </label>
            `;
        }).join('');

        return `
            <article class="weapon-row" data-weapon-id="${escapeAttr(weapon.id)}">
                <div class="weapon-fields">
                    ${fields}
                </div>
                <button class="btn danger compact" type="button" data-action="delete-weapon" data-weapon-id="${escapeAttr(weapon.id)}">Remove weapon</button>
            </article>
        `;
    }

    function renderReminder(unit, reminder) {
        const phaseChoices = PHASES
            .filter(phase => phase.id !== 'all' && phase.id !== 'once')
            .map(phase => {
                const checked = reminder.phaseTags.includes(phase.id) ? 'checked' : '';
                return `
                    <label>
                        <input type="checkbox" data-field="reminder-phase" data-reminder-id="${escapeAttr(reminder.id)}" data-phase="${phase.id}" ${checked}>
                        <span>${escapeHtml(phase.label)}</span>
                    </label>
                `;
            }).join('');

        return `
            <article class="reminder-row ${reminder.used ? 'used' : ''}" data-reminder-id="${escapeAttr(reminder.id)}">
                <div class="reminder-main">
                    <label>
                        Title
                        <input data-field="reminder-title" data-reminder-id="${escapeAttr(reminder.id)}" value="${escapeAttr(reminder.title)}" autocomplete="off" placeholder="Short reminder name">
                    </label>
                    <label>
                        Timing
                        <input data-field="reminder-timing" data-reminder-id="${escapeAttr(reminder.id)}" value="${escapeAttr(reminder.timing)}" autocomplete="off" placeholder="Start of phase, after shooting, when targeted">
                    </label>
                </div>
                <label>
                    Reminder text
                    <textarea data-field="reminder-text" data-reminder-id="${escapeAttr(reminder.id)}" placeholder="Write the reminder in your own words">${escapeHtml(reminder.text)}</textarea>
                </label>
                <div class="phase-picker">
                    ${phaseChoices}
                </div>
                <div class="reminder-flags">
                    <label>
                        <input type="checkbox" data-field="reminder-once" data-reminder-id="${escapeAttr(reminder.id)}" ${reminder.oncePerGame ? 'checked' : ''}>
                        <span>Once-per-game or limited use</span>
                    </label>
                    <label class="${reminder.oncePerGame ? '' : 'disabled'}">
                        <input type="checkbox" data-field="reminder-used" data-reminder-id="${escapeAttr(reminder.id)}" ${reminder.used ? 'checked' : ''} ${reminder.oncePerGame ? '' : 'disabled'}>
                        <span>Used this game</span>
                    </label>
                    <button class="btn danger compact" type="button" data-action="delete-reminder" data-reminder-id="${escapeAttr(reminder.id)}">Remove</button>
                </div>
            </article>
        `;
    }

    function renderSummary() {
        const army = getActiveArmy();
        const units = army?.units || [];
        const filtered = getFilteredUnits();
        const used = units.reduce((count, unit) => {
            return count + unit.reminders.filter(reminder => reminder.oncePerGame && reminder.used).length;
        }, 0);

        els.unitCount.textContent = units.length;
        els.visibleCount.textContent = filtered.length;
        els.usedCount.textContent = used;
        els.resetFlagsBtn.disabled = used === 0;
    }

    function getFilteredUnits() {
        const army = getActiveArmy();
        if (!army) return [];
        return army.units.filter(unit => {
            const phaseMatch = activePhase === 'all'
                || (activePhase === 'once' && unit.reminders.some(reminder => reminder.oncePerGame))
                || unit.reminders.some(reminder => reminder.phaseTags.includes(activePhase));
            const searchMatch = !searchTerm || getUnitSearchText(unit).includes(searchTerm);
            return phaseMatch && searchMatch;
        });
    }

    function getUnitSearchText(unit) {
        const reminderText = unit.reminders.map(reminder => [
            reminder.title,
            reminder.text,
            reminder.timing,
            reminder.phaseTags.join(' '),
            reminder.oncePerGame ? 'once once-per-game limited use' : '',
            reminder.used ? 'used' : ''
        ].join(' ')).join(' ');
        const profileText = [
            ...PROFILE_FIELDS.map(field => unit.profile[field.key]),
            unit.profile.notes
        ].join(' ');
        const weaponText = unit.weapons.map(weapon => {
            return WEAPON_FIELDS.map(field => weapon[field.key]).join(' ');
        }).join(' ');

        return [
            unit.name,
            unit.role,
            unit.modelCount,
            unit.points,
            profileText,
            unit.keywords.join(' '),
            unit.wargear.join(' '),
            weaponText,
            unit.notes,
            unit.importNotes.join(' '),
            reminderText
        ].join(' ').toLowerCase();
    }

    function handleUnitCardClick(event) {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        const card = event.target.closest('[data-unit-id]');
        const unit = card ? findUnit(card.dataset.unitId) : null;
        const action = button.dataset.action;

        if (action === 'toggle-unit' && unit) {
            if (expandedUnits.has(unit.id)) {
                expandedUnits.delete(unit.id);
            } else {
                expandedUnits.add(unit.id);
            }
            renderUnits();
            return;
        }

        if (action === 'delete-unit' && unit) {
            const army = getActiveArmy();
            if (!army || !confirm(`Delete "${unit.name}"?`)) return;
            army.units = army.units.filter(item => item.id !== unit.id);
            expandedUnits.delete(unit.id);
            saveState();
            render();
            return;
        }

        if (action === 'add-reminder' && unit) {
            unit.reminders.push(createReminder());
            saveState();
            renderUnits();
            renderSummary();
            return;
        }

        if (action === 'add-weapon' && unit) {
            unit.weapons.push(createWeaponProfile());
            saveState();
            renderUnits();
            renderSummary();
            return;
        }

        if (action === 'delete-weapon' && unit) {
            const weaponId = button.dataset.weaponId;
            unit.weapons = unit.weapons.filter(weapon => weapon.id !== weaponId);
            saveState();
            renderUnits();
            renderSummary();
            return;
        }

        if (action === 'delete-reminder' && unit) {
            const reminderId = button.dataset.reminderId;
            unit.reminders = unit.reminders.filter(reminder => reminder.id !== reminderId);
            saveState();
            renderUnits();
            renderSummary();
        }
    }

    function handleUnitCardInput(event) {
        const field = event.target.dataset.field;
        if (!field) return;
        const card = event.target.closest('[data-unit-id]');
        const unit = card ? findUnit(card.dataset.unitId) : null;
        if (!unit) return;

        if (field.startsWith('unit-')) {
            updateUnitField(unit, field, event.target.value);
            saveState();
            renderSummary();
            return;
        }

        if (field.startsWith('profile-')) {
            updateProfileField(unit, field, event.target.value);
            saveState();
            renderSummary();
            return;
        }

        if (field.startsWith('weapon-')) {
            updateWeaponField(unit, event.target.dataset.weaponId, field, event.target.value);
            saveState();
            renderSummary();
            return;
        }

        const reminder = findReminder(unit, event.target.dataset.reminderId);
        if (!reminder) return;
        if (field === 'reminder-title') reminder.title = event.target.value;
        if (field === 'reminder-text') reminder.text = event.target.value;
        if (field === 'reminder-timing') reminder.timing = event.target.value;
        saveState();
        renderSummary();
    }

    function handleUnitCardChange(event) {
        const field = event.target.dataset.field;
        if (!field) return;
        const card = event.target.closest('[data-unit-id]');
        const unit = card ? findUnit(card.dataset.unitId) : null;
        if (!unit) return;
        const reminder = findReminder(unit, event.target.dataset.reminderId);
        if (!reminder) return;

        if (field === 'reminder-phase') {
            const phase = event.target.dataset.phase;
            reminder.phaseTags = event.target.checked
                ? Array.from(new Set([...reminder.phaseTags, phase]))
                : reminder.phaseTags.filter(tag => tag !== phase);
        }

        if (field === 'reminder-once') {
            reminder.oncePerGame = event.target.checked;
            if (!reminder.oncePerGame) {
                reminder.used = false;
            }
        }

        if (field === 'reminder-used') {
            reminder.used = event.target.checked && reminder.oncePerGame;
        }

        saveState();
        render();
    }

    function updateUnitField(unit, field, value) {
        if (field === 'unit-name') unit.name = value;
        if (field === 'unit-role') unit.role = value;
        if (field === 'unit-models') unit.modelCount = value;
        if (field === 'unit-points') unit.points = value;
        if (field === 'unit-keywords') unit.keywords = splitList(value);
        if (field === 'unit-wargear') unit.wargear = splitLines(value);
        if (field === 'unit-notes') unit.notes = value;
    }

    function updateProfileField(unit, field, value) {
        const key = field.replace(/^profile-/, '');
        if (key === 'notes') {
            unit.profile.notes = value;
            return;
        }
        if (PROFILE_FIELDS.some(profileField => profileField.key === key)) {
            unit.profile[key] = value;
        }
    }

    function updateWeaponField(unit, weaponId, field, value) {
        const weapon = findWeapon(unit, weaponId);
        if (!weapon) return;
        const key = field.replace(/^weapon-/, '');
        if (WEAPON_FIELDS.some(weaponField => weaponField.key === key)) {
            weapon[key] = value;
        }
    }

    function findUnit(unitId) {
        return getActiveArmy()?.units.find(unit => unit.id === unitId) || null;
    }

    function findReminder(unit, reminderId) {
        return unit.reminders.find(reminder => reminder.id === reminderId) || null;
    }

    function findWeapon(unit, weaponId) {
        return unit.weapons.find(weapon => weapon.id === weaponId) || null;
    }

    function splitList(value) {
        return stringValue(value).split(',').map(item => item.trim()).filter(Boolean);
    }

    function splitLines(value) {
        return stringValue(value).split(/\r?\n/).map(item => item.trim()).filter(Boolean);
    }

    function readTextFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = reject;
            reader.readAsText(file);
        });
    }

    function exportJson() {
        const data = JSON.stringify(appState, null, 2);
        const activeArmy = getActiveArmy();
        const safeName = (activeArmy?.name || 'warhammer-40k-reference')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'warhammer-40k-reference';
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${safeName}-backup.json`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        setStatus(els.backupStatus, 'JSON backup exported.');
    }

    function setStatus(element, message, isError = false) {
        element.textContent = message;
        element.classList.toggle('error', isError);
    }

    function escapeHtml(value) {
        return stringValue(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function escapeAttr(value) {
        return escapeHtml(value);
    }

    function parseNewRecruitText(text) {
        const army = createArmy({
            name: 'Imported NewRecruit list',
            source: 'newrecruit-text'
        });
        const diagnostics = {
            preservedLines: 0,
            detectedUnitLines: 0
        };

        let currentRole = '';
        let currentUnit = null;
        const lines = stringValue(text).split(/\r?\n/);

        lines.forEach(rawLine => {
            const cleanedLine = cleanRosterLine(rawLine);
            if (!cleanedLine || isDivider(cleanedLine)) {
                return;
            }

            const metadataHandled = applyRosterMetadata(army, cleanedLine);
            if (metadataHandled) {
                return;
            }

            if (isRoleHeader(cleanedLine)) {
                currentRole = titleCase(cleanedLine);
                return;
            }

            const parsedUnit = parseUnitLine(cleanedLine);
            if (parsedUnit) {
                currentUnit = createUnit({
                    name: parsedUnit.name,
                    modelCount: parsedUnit.modelCount,
                    points: parsedUnit.points,
                    role: currentRole,
                    wargear: parsedUnit.inlineWargear ? [parsedUnit.inlineWargear] : []
                });
                army.units.push(currentUnit);
                diagnostics.detectedUnitLines += 1;
                return;
            }

            if (currentUnit) {
                if (isLikelyWargearLine(rawLine, cleanedLine)) {
                    currentUnit.wargear.push(cleanWargearLine(cleanedLine));
                } else {
                    currentUnit.importNotes.push(cleanedLine);
                    diagnostics.preservedLines += 1;
                }
                return;
            }

            army.importNotes.push(cleanedLine);
            diagnostics.preservedLines += 1;
        });

        if (!army.units.length) {
            fallbackUnitsFromPlainLines(army, lines, diagnostics);
        }

        if (!army.name || army.name === 'Imported NewRecruit list') {
            army.name = buildImportedArmyName(army);
        }

        army.units.forEach(unit => {
            unit.wargear = Array.from(new Set(unit.wargear.map(cleanWargearLine).filter(Boolean)));
            unit.importNotes = Array.from(new Set(unit.importNotes.filter(Boolean)));
        });

        return { army: normalizeArmy(army), diagnostics };
    }

    function cleanRosterLine(rawLine) {
        return stringValue(rawLine)
            .replace(/\t/g, ' ')
            .replace(/\u00a0/g, ' ')
            .replace(/[•◦]/g, '-')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function isDivider(line) {
        return /^[+\-=*_#\s]{5,}$/.test(line);
    }

    function applyRosterMetadata(army, line) {
        const clean = line.replace(/^\++\s*/, '').replace(/\s*\++$/, '').trim();

        const fieldMatch = clean.match(/^([^:]+):\s*(.+)$/);
        if (fieldMatch) {
            const key = fieldMatch[1].trim().toLowerCase();
            const value = fieldMatch[2].trim();
            if (/^(army|list|roster)( name)?$/.test(key)) {
                army.name = value;
                return true;
            }
            if (/^(faction|faction keyword|army faction)$/.test(key)) {
                army.faction = value;
                return true;
            }
            if (/^detachment$/.test(key)) {
                army.detachment = value;
                return true;
            }
            if (/^(battle size|game type|total army points|points limit|created with|exported with)$/.test(key)) {
                army.importNotes.push(clean);
                return true;
            }
        }

        const rosterMatch = clean.match(/army roster(?:\s*\(([^)]+)\))?/i);
        if (rosterMatch) {
            army.name = 'NewRecruit army roster';
            if (rosterMatch[1] && !army.faction) {
                army.faction = rosterMatch[1].replace(/\[[^\]]+]/g, '').trim();
            }
            army.importNotes.push(clean);
            return true;
        }

        return false;
    }

    function isRoleHeader(line) {
        const lettersOnly = line.replace(/[^A-Za-z ]/g, '').trim();
        const normalized = lettersOnly.toUpperCase();
        if (ROLE_HEADERS.has(normalized)) {
            return true;
        }
        return normalized.length > 2
            && normalized.length < 45
            && lettersOnly === normalized
            && !/\b(PTS?|POINTS?|TOTAL|ROSTER)\b/i.test(line);
    }

    function parseUnitLine(line) {
        if (/^[-*+]\s/.test(line)) return null;
        if (/\b(total|points limit|battle size|detachment|faction|warlord trait|enhancement)\b/i.test(line)) return null;

        const pointsMatch = line.match(/(?:\(|\[)?\s*(\d{1,4})\s*(?:pts?|points)\s*(?:\)|\])?/i);
        if (!pointsMatch) return null;

        let name = line
            .replace(pointsMatch[0], '')
            .replace(/\[[^\]]*]/g, '')
            .replace(/\([^)]*(?:models?|model)[^)]*\)/gi, '')
            .replace(/\s+-\s*$/, '')
            .trim();

        let inlineWargear = '';
        const selectionMatch = name.match(/\s+-\s+(.+)$/);
        if (selectionMatch) {
            inlineWargear = selectionMatch[1].trim();
            name = name.slice(0, selectionMatch.index).trim();
        }

        let modelCount = '';
        const leadingCount = name.match(/^(\d+)\s*x\s+(.+)$/i);
        const trailingModels = line.match(/\b(\d+)\s+models?\b/i);
        if (leadingCount) {
            modelCount = leadingCount[1];
            name = leadingCount[2].trim();
        } else if (trailingModels) {
            modelCount = trailingModels[1];
        }

        name = name
            .replace(/^\d+\.\s*/, '')
            .replace(/^[-*]\s*/, '')
            .replace(/\s{2,}/g, ' ')
            .trim();

        if (!name || name.length > 90) {
            return null;
        }

        return {
            name,
            modelCount,
            points: pointsMatch[1],
            inlineWargear
        };
    }

    function isLikelyWargearLine(rawLine, cleanedLine) {
        if (!cleanedLine) return false;
        if (/^[-*+]\s+/.test(cleanedLine)) return true;
        if (/^\s{2,}\S/.test(rawLine)) return true;
        if (/^\d+\s*x\s+/i.test(cleanedLine) && !/\b(pts?|points)\b/i.test(cleanedLine)) return true;
        if (/^(selections?|wargear|weapon|loadout):/i.test(cleanedLine)) return true;
        return false;
    }

    function cleanWargearLine(line) {
        return stringValue(line)
            .replace(/^[-*+]\s*/, '')
            .replace(/^wargear:\s*/i, '')
            .replace(/^selections?:\s*/i, '')
            .trim();
    }

    function fallbackUnitsFromPlainLines(army, lines, diagnostics) {
        const candidates = lines
            .map(cleanRosterLine)
            .filter(line => line && !isDivider(line))
            .filter(line => !applyRosterMetadata({ importNotes: [] }, line))
            .filter(line => !isRoleHeader(line))
            .filter(line => !/^[-*+]\s+/.test(line))
            .filter(line => line.length <= 70)
            .slice(0, 40);

        candidates.forEach(line => {
            army.units.push(createUnit({
                name: line,
                importNotes: ['Imported as a unit name because no point-formatted unit lines were detected.']
            }));
        });
        diagnostics.detectedUnitLines = candidates.length;
    }

    function buildImportedArmyName(army) {
        const pieces = [army.faction, army.detachment].filter(Boolean);
        return pieces.length ? pieces.join(' - ') : 'Imported NewRecruit list';
    }

    function titleCase(value) {
        return stringValue(value).toLowerCase().replace(/\b[a-z]/g, char => char.toUpperCase());
    }

    if (typeof window !== 'undefined') {
        window.addEventListener('DOMContentLoaded', init);
        window.Warhammer40KUnitReference = {
            parseNewRecruitText,
            normalizeState
        };
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {
            parseNewRecruitText,
            normalizeState,
            PHASES
        };
    }
}());
