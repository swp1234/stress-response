// The second tap of a double tap must not answer the next question or press what appears under the finger.
(function (options) {
  var last = null;
  document.addEventListener('click', function (e) {
    if (!e.isTrusted || !e.detail) return; // keyboard and scripts
    var quick = last && e.timeStamp - last.time < 400 && Math.abs(e.clientX - last.x) < 30 && Math.abs(e.clientY - last.y) < 30;
    if (quick && (e.target !== last.target || e.target.closest(options))) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    last = { time: e.timeStamp, x: e.clientX, y: e.clientY, target: e.target };
  }, true);
})('#options-container .option-btn');
// Stress Response Test - Fight, Flight, Freeze, or Fawn?
// 8 questions, 4 stress response types
// Each option position maps to one response; the result is read from the eight picks

const QUESTIONS = [
    { id: 0, icon: '\u{1F6A8}', questionKey: 'question.0', options: ['question.0a', 'question.0b', 'question.0c', 'question.0d'] },
    { id: 1, icon: '\u{1F4A2}', questionKey: 'question.1', options: ['question.1a', 'question.1b', 'question.1c', 'question.1d'] },
    { id: 2, icon: '\u{1F465}', questionKey: 'question.2', options: ['question.2a', 'question.2b', 'question.2c', 'question.2d'] },
    { id: 3, icon: '\u{1F3E2}', questionKey: 'question.3', options: ['question.3a', 'question.3b', 'question.3c', 'question.3d'] },
    { id: 4, icon: '\u{1F494}', questionKey: 'question.4', options: ['question.4a', 'question.4b', 'question.4c', 'question.4d'] },
    { id: 5, icon: '\u{23F0}', questionKey: 'question.5', options: ['question.5a', 'question.5b', 'question.5c', 'question.5d'] },
    { id: 6, icon: '\u{1F30A}', questionKey: 'question.6', options: ['question.6a', 'question.6b', 'question.6c', 'question.6d'] },
    { id: 7, icon: '\u{1F30C}', questionKey: 'question.7', options: ['question.7a', 'question.7b', 'question.7c', 'question.7d'] }
];

const TYPE_ORDER = ['fight', 'flight', 'freeze', 'fawn'];
const TYPE_EMOJI = { fight: '\u{2694}\u{FE0F}', flight: '\u{1F3C3}', freeze: '\u{1F9CA}', fawn: '\u{1F98C}' };

// Two scenes per setting, so an answer can be compared with its partner.
const SETTINGS = { sudden: [0, 5], people: [2, 3], work: [1, 6], self: [4, 7] };
const SETTING_ORDER = Object.keys(SETTINGS);
const settingOf = (scene) => SETTING_ORDER.find((name) => SETTINGS[name].includes(scene));

// Turns the eight answers into locale keys. Same answers, same reading; nothing here is random.
function readAnswers(answers) {
    const picks = answers.map((answer) => ({ scene: answer.question, option: answer.option, type: TYPE_ORDER[answer.option] }));
    const counts = Object.fromEntries(TYPE_ORDER.map((type) => [type, picks.filter((pick) => pick.type === type).length]));
    const top = Math.max(...Object.values(counts));
    const leaders = TYPE_ORDER.filter((type) => counts[type] === top);
    const second = Math.max(0, ...TYPE_ORDER.filter((type) => !leaders.includes(type)).map((type) => counts[type]));
    const seconds = second ? TYPE_ORDER.filter((type) => counts[type] === second && !leaders.includes(type)) : [];
    const settings = SETTING_ORDER.map((name) => {
        const types = SETTINGS[name].map((scene) => picks.find((pick) => pick.scene === scene).type);
        return { name, types, same: types[0] === types[1] };
    });
    const inSetting = (type, name) => settings.find((item) => item.name === name).types.filter((item) => item === type).length;

    let lead;
    if (leaders.length === 4) lead = 'even';
    else if (leaders.length === 2) lead = 'tie.' + leaders.join('_');
    else if (top === picks.length) lead = 'only.' + leaders[0];
    else if (seconds.length === 1) lead = 'pair.' + leaders[0] + '_' + seconds[0];
    else lead = 'spread.' + leaders[0];

    let strength = null;
    if (leaders.length === 1 && top < picks.length) {
        if (top >= 6) strength = 'strength.clear';
        else if (top - second === 1) strength = 'strength.close';
    }

    // The odd answer is the rarest kind; among equals, one that broke with its partner scene.
    const others = picks.filter((pick) => !leaders.includes(pick.type));
    const rarest = Math.min(...others.map((pick) => counts[pick.type]));
    const rare = others.filter((pick) => counts[pick.type] === rarest);
    const odd = rare.find((pick) => leaders.some((type) => inSetting(type, settingOf(pick.scene)))) || rare[0] || null;
    let oddNote = 'odd.none_level';
    if (odd) oddNote = rarest === 1 ? 'odd.once' : 'odd.few';
    else if (top === picks.length) oddNote = 'odd.none_same';

    // Evidence: every leading response, from different settings first, then the runner-up.
    const evidence = [];
    const take = (type) => {
        const free = picks.filter((pick) => pick.type === type && pick !== odd && !evidence.includes(pick));
        const used = evidence.map((pick) => settingOf(pick.scene));
        const pick = free.find((item) => !used.includes(settingOf(item.scene))) || free[0];
        if (pick) evidence.push(pick);
    };
    leaders.forEach(take);
    if (leaders.length === 1) {
        take(leaders[0]);
        const before = evidence.length;
        if (seconds.length) take(seconds[0]);
        if (evidence.length === before) take(leaders[0]);
    }

    const matched = settings.filter((item) => item.same);
    let summary = 'summary.none';
    if (matched.length === 1) summary = 'summary.one';
    else if (matched.length > 1) summary = matched.every((item) => item.types[0] === matched[0].types[0]) ? 'summary.same' : 'summary.differ';

    // One thing to try: the leading response in the setting where it was strongest.
    // Level responses are settled by the most recent answer, not by a fixed order.
    const latest = picks.slice().reverse();
    let action = null;
    latest.filter((pick) => leaders.includes(pick.type)).forEach((pick) => {
        const name = settingOf(pick.scene);
        const weight = inSetting(pick.type, name);
        if (!action || weight > action.weight) action = { name, type: pick.type, weight };
    });

    return {
        counts, leaders, lead, strength, evidence, odd, oddNote, settings, summary, action,
        rest: picks.filter((pick) => pick !== odd && !evidence.includes(pick))
    };
}

function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
}

class StressResponseApp {
    constructor() {
        this.currentQuestion = 0;
        this.answers = [];
        this.locked = false;
        this.trackedStages = new Set();
        this.init();
    }

    trackStage(name) {
        if (this.trackedStages.has(name)) return;
        this.trackedStages.add(name);
        if (typeof gtag === 'function') {
            gtag('event', name, { event_category: 'stress_response' });
        }
    }

    async init() {
        if (window.i18n) {
            await window.i18n.init();
        }

        this.bindEvents();
        this.initTheme();
        this.hideLoader();

        this.updateDestinations();
        this.trackStage('stress_response_view');
    }

    bindEvents() {
        const startBtn = document.getElementById('start-btn');
        if (startBtn) startBtn.addEventListener('click', () => this.startQuiz());

        const retryBtn = document.getElementById('retry-btn');
        if (retryBtn) retryBtn.addEventListener('click', () => this.restart());

        const themeToggle = document.getElementById('theme-toggle');
        if (themeToggle) themeToggle.addEventListener('click', () => this.toggleTheme());

        const langToggle = document.getElementById('lang-toggle');
        const langMenu = document.getElementById('lang-menu');
        if (langToggle && langMenu) {
            langToggle.addEventListener('click', (e) => {
                e.stopPropagation();
                langMenu.classList.toggle('hidden');
            });
            document.querySelectorAll('.lang-option').forEach(btn => {
                btn.addEventListener('click', async () => {
                    const lang = btn.getAttribute('data-lang');
                    if (window.i18n) await window.i18n.setLanguage(lang);
                    this.updateDestinations();
                    this.redraw();
                    langMenu.classList.add('hidden');
                });
            });
            document.addEventListener('click', () => langMenu.classList.add('hidden'));
        }

        document.getElementById('share-page')?.addEventListener('click', () => this.sharePage());
        document.getElementById('next-action')?.addEventListener('click', () => {
            this.trackStage('stress_response_next_click');
            if (typeof gtag === 'function') {
                gtag('event', 'content_cta_click', {
                    cta_surface: 'stress_response_next',
                    destination: document.getElementById('next-action').getAttribute('href'),
                    source: 'stress_response_result',
                    lang: window.i18n?.getCurrentLanguage() || 'ko'
                });
            }
        });
        document.querySelector('.related-grid')?.addEventListener('click', (event) => {
            const card = event.target.closest('.related-card');
            if (card) {
                this.trackStage('stress_response_related_click');
                const lang = window.i18n?.getCurrentLanguage() || 'ko';
                if (typeof gtag === 'function') {
                    gtag('event', 'content_cta_click', {
                        cta_surface: 'stress_response_related',
                        destination: card.getAttribute('href'),
                        source: 'stress_response_result',
                        lang: lang
                    });
                }
                if (!event.defaultPrevented && card.getAttribute('href')) {
                    event.preventDefault();
                    const targetUrl = new URL(card.getAttribute('href'), window.location.origin);
                    targetUrl.searchParams.set('lang', lang);
                    targetUrl.searchParams.set('source', 'stress_response_related');
                    window.location.href = targetUrl.toString();
                }
            }
        });
    }

    updateDestinations() {
        const lang = window.i18n?.getCurrentLanguage() || 'ko';
        const next = document.getElementById('next-action');
        if (next) next.href = '/stress-check/?lang=' + encodeURIComponent(lang) + '&source=stress_response_result';
        document.querySelectorAll('.related-grid a').forEach(a => {
            try {
                const u = new URL(a.getAttribute('href'), window.location.origin);
                u.searchParams.set('lang', lang);
                u.searchParams.set('source', 'stress_response_related');
                a.href = u.pathname + u.search;
            } catch(e) {}
        });
    }

    hideLoader() {
        const loader = document.getElementById('app-loader');
        if (loader) {
            setTimeout(() => {
                loader.classList.add('hidden');
                setTimeout(() => loader.style.display = 'none', 400);
            }, 600);
        }
    }

    initTheme() {
        if (localStorage.getItem('theme') === 'dark') {
            document.documentElement.removeAttribute('data-theme');
            document.documentElement.removeAttribute('data-dopabrain-theme');
        } else {
            const toggle = document.getElementById('theme-toggle');
            if (toggle) toggle.textContent = '\u{2600}';
        }
    }

    toggleTheme() {
        const current = document.documentElement.getAttribute('data-theme');
        const toggle = document.getElementById('theme-toggle');
        if (current === 'light') {
            document.documentElement.removeAttribute('data-theme');
            document.documentElement.removeAttribute('data-dopabrain-theme');
            if (toggle) toggle.textContent = '\u{1F319}';
            localStorage.setItem('theme', 'dark');
        } else {
            document.documentElement.setAttribute('data-theme', 'light');
            document.documentElement.setAttribute('data-dopabrain-theme', 'd');
            if (toggle) toggle.textContent = '\u{2600}';
            localStorage.setItem('theme', 'light');
        }
    }

    showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        const screen = document.getElementById(screenId);
        if (screen) screen.classList.add('active');
    }

    startQuiz() {
        this.currentQuestion = 0;
        this.answers = [];
        this.showScreen('question-screen');
        this.renderQuestion();

        this.trackStage('stress_response_start');
    }

    // After a language change, rewrite whatever the current screen built from the locale.
    redraw() {
        const active = document.querySelector('.screen.active');
        if (active?.id === 'question-screen') this.renderQuestion();
        if (active?.id === 'result-screen') this.renderResult();
    }

    renderQuestion() {
        const q = QUESTIONS[this.currentQuestion];
        const t = window.i18n ? window.i18n.t.bind(window.i18n) : (k) => k;

        const fill = document.getElementById('progress-fill');
        if (fill) fill.style.width = ((this.currentQuestion / 8) * 100) + '%';

        const counter = document.getElementById('q-current');
        if (counter) counter.textContent = this.currentQuestion + 1;

        const icon = document.getElementById('question-icon');
        if (icon) icon.textContent = q.icon;

        const text = document.getElementById('question-text');
        if (text) text.textContent = t(q.questionKey);

        const container = document.getElementById('options-container');
        if (!container) return;
        container.innerHTML = '';

        const labels = ['A', 'B', 'C', 'D'];
        q.options.forEach((optKey, idx) => {
            const btn = document.createElement('button');
            btn.className = 'option-btn';
            btn.appendChild(make('span', 'option-label', labels[idx]));
            btn.appendChild(make('span', 'option-text', t(optKey)));
            btn.addEventListener('click', () => this.selectOption(q.id, idx, btn), { once: true });
            if (this.locked) {
                btn.disabled = true;
                btn.classList.toggle('selected', this.answers[this.currentQuestion]?.option === idx);
            }
            container.appendChild(btn);
        });
    }

    selectOption(questionId, optionIdx, btn) {
        if (btn.disabled) return;
        document.querySelectorAll('.option-btn').forEach(b => b.classList.remove('selected'));
        document.querySelectorAll('.option-btn').forEach(b => { b.disabled = true; });
        btn.classList.add('selected');

        this.locked = true;
        this.answers.push({ question: questionId, option: optionIdx });
        if (this.answers.length === 4) this.trackStage('stress_response_progress');

        setTimeout(() => {
            this.locked = false;
            this.currentQuestion++;
            if (this.currentQuestion < 8) {
                this.renderQuestion();
            } else {
                this.showResult();
            }
        }, 400);
    }

    showResult() {
        this.renderResult();
        this.showScreen('result-screen');
        window.scrollTo(0, 0);
        document.getElementById('result-title')?.focus({ preventScroll: true });

        this.spawnConfetti();
        this.updateDestinations();
        this.trackStage('stress_response_complete');
    }

    renderResult() {
        const box = document.getElementById('answer-reading');
        if (!box || this.answers.length < QUESTIONS.length) return;
        const t = window.i18n ? window.i18n.t.bind(window.i18n) : (k) => k;
        const say = (key) => t('reading.' + key);
        const name = (type) => t('type.' + type + '.name');
        const result = readAnswers(this.answers);
        const restOpen = box.querySelector('.reading-rest')?.open;

        document.getElementById('result-emoji').textContent = result.leaders.map((type) => TYPE_EMOJI[type]).join(' ');
        document.getElementById('result-title').textContent = result.leaders.length === 4 ? say('head.even_title') : result.leaders.map(name).join(' · ');

        const section = (key) => {
            const node = make('section', 'reading-section');
            node.appendChild(make('h2', 'reading-heading', say('head.' + key)));
            return node;
        };
        const answerCard = (pick) => {
            const card = make('div', 'reading-answer');
            card.appendChild(make('p', 'reading-scene', say('scene.s' + pick.scene)));
            card.appendChild(make('p', 'reading-pick', t(QUESTIONS[pick.scene].options[pick.option])));
            card.appendChild(make('p', 'reading-note', say('read.s' + pick.scene + '_' + pick.type)));
            return card;
        };

        const core = make('section', 'reading-core');
        core.appendChild(make('p', 'reading-lead', say(result.lead)));
        if (result.strength) core.appendChild(make('p', 'reading-strength', say(result.strength)));
        const counts = make('ul', 'reading-counts');
        TYPE_ORDER.forEach((type) => {
            const row = make('li', result.leaders.includes(type) ? 'is-top' : '');
            row.appendChild(make('span', 'reading-count-name', name(type)));
            const pips = make('span', 'reading-pips');
            pips.setAttribute('aria-hidden', 'true');
            QUESTIONS.forEach((_, index) => pips.appendChild(make('i', index < result.counts[type] ? 'on' : '')));
            row.appendChild(pips);
            row.appendChild(make('span', 'reading-count', result.counts[type] + '/' + QUESTIONS.length));
            counts.appendChild(row);
        });
        core.appendChild(counts);

        const evidence = section('evidence');
        result.evidence.forEach((pick) => evidence.appendChild(answerCard(pick)));

        const odd = section('odd');
        odd.appendChild(make('p', 'reading-text', say(result.oddNote)));
        if (result.odd) odd.appendChild(answerCard(result.odd));

        const settings = section('settings');
        settings.appendChild(make('p', 'reading-text', say(result.summary)));
        result.settings.forEach((item) => {
            const row = make('div', 'reading-answer');
            row.appendChild(make('p', 'reading-scene', say('setting.' + item.name)));
            row.appendChild(make('p', 'reading-pick', (item.same ? item.types.slice(0, 1) : item.types).map(name).join(' / ')));
            row.appendChild(make('p', 'reading-note', say(item.same ? 'same.' + item.name + '_' + item.types[0] : 'mixed.' + item.name)));
            settings.appendChild(row);
        });

        const action = section('try');
        action.classList.add('reading-try');
        action.appendChild(make('p', 'reading-text', say('try.' + result.action.name + '_' + result.action.type)));

        const rest = make('details', 'reading-section reading-rest');
        rest.open = Boolean(restOpen);
        rest.appendChild(make('summary', 'reading-heading', say('head.rest')));
        result.rest.forEach((pick) => rest.appendChild(answerCard(pick)));

        box.replaceChildren(core, evidence, odd, settings, action, rest);
    }

    spawnConfetti() {
        const container = document.getElementById('confetti-container');
        if (!container) return;
        container.innerHTML = '';
        const colors = ['#6366f1', '#818cf8', '#fda4af', '#4f46e5', '#8b5cf6', '#e0e7ff', '#312e81'];
        for (let i = 0; i < 40; i++) {
            const piece = document.createElement('div');
            piece.className = 'confetti-piece';
            piece.style.left = Math.random() * 100 + '%';
            piece.style.background = colors[Math.floor(Math.random() * colors.length)];
            piece.style.animationDelay = (Math.random() * 2) + 's';
            piece.style.animationDuration = (2 + Math.random() * 2) + 's';
            container.appendChild(piece);
        }
    }

    restart() {
        this.answers = [];
        this.currentQuestion = 0;
        this.locked = false;
        ['answer-reading', 'result-title', 'result-emoji', 'confetti-container'].forEach((id) => document.getElementById(id)?.replaceChildren());
        this.showScreen('intro-screen');
        window.scrollTo(0, 0);
    }

    async sharePage() {
        const t = window.i18n ? window.i18n.t.bind(window.i18n) : (key) => key;
        const shareData = {
            title: t('meta.og_title'),
            text: t('share.text'),
            url: 'https://dopabrain.com/stress-response/?lang=' + document.documentElement.lang
        };
        try {
            if (navigator.share) {
                await navigator.share(shareData);
            } else if (!await SaveShare.copy(shareData.text + ' ' + shareData.url)) {
                return;
            }
            this.trackStage('stress_response_share');
            const button = document.getElementById('share-page');
            if (button) {
                const original = button.textContent;
                button.textContent = t('share.success');
                setTimeout(() => { button.textContent = original; }, 2000);
            }
        } catch (e) {
            if (e?.name !== 'AbortError') console.error('Share failed');
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.stressResponseApp = new StressResponseApp();
});
