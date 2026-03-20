// --- Data loading ---

const CANDIDATES = [
    { name: 'Barseghian', ally: 'Kobryn' },
    { name: 'Trautmann', ally: 'Jakubowicz' },
    { name: 'Vetter', ally: null },
];

async function loadExtraits() {
    const allNames = new Set();
    for (const c of CANDIDATES) {
        allNames.add(c.name);
        if (c.ally) allNames.add(c.ally);
    }

    const data = {};
    for (const name of allNames) {
        try {
            const resp = await fetch(`Extraits/${name}.md`);
            if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
            const text = await resp.text();
            data[name] = text
                .split('\n')
                .map(line => line.replace(/^- /, '').trim())
                .filter(line => line.length > 0);
        } catch (e) {
            console.error(`Erreur chargement ${name}:`, e);
            data[name] = [];
        }
    }
    return data;
}

// --- App state ---

let extraitsData = {};
let candidates = []; // main candidate names only
let maxExtraits = 0;
let chosenCount = 0;
let quizQuestions = []; // { candidate, source, text }
let currentQuestion = 0;
let answers = []; // { candidate, source, text, answer }

// --- DOM refs ---

const screenWelcome = document.getElementById('screen-welcome');
const screenQuiz = document.getElementById('screen-quiz');
const screenResults = document.getElementById('screen-results');

const numCandidatesEl = document.getElementById('num-candidates');
const maxExtraitsEl = document.getElementById('max-extraits');
const numExtraitsInput = document.getElementById('num-extraits');
const includeAlliesCheckbox = document.getElementById('include-allies');
const btnStart = document.getElementById('btn-start');

const progressBar = document.getElementById('progress-bar');
const progressText = document.getElementById('progress-text');
const extraitText = document.getElementById('extrait-text');
const actionBtns = document.querySelectorAll('.actions .btn');

const resultsSummary = document.getElementById('results-summary');
const resultsDetail = document.getElementById('results-detail');
const btnRestart = document.getElementById('btn-restart');

// --- Screen management ---

function showScreen(screen) {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    screen.classList.add('active');
    window.scrollTo(0, 0);
}

// --- Shuffle (Fisher-Yates) ---

function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// --- Init ---

function computeMaxExtraits() {
    const withAllies = includeAlliesCheckbox.checked;
    if (withAllies) {
        return Math.min(...CANDIDATES.map(c => {
            if (c.ally && extraitsData[c.ally] && extraitsData[c.ally].length > 0) {
                const maxFromMain = Math.floor(extraitsData[c.name].length / 0.8);
                const maxFromAlly = Math.floor(extraitsData[c.ally].length / 0.2);
                return Math.min(maxFromMain, maxFromAlly);
            }
            return extraitsData[c.name].length;
        }));
    }
    return Math.min(...candidates.map(c => extraitsData[c].length));
}

function updateMaxExtraits() {
    maxExtraits = computeMaxExtraits();
    maxExtraitsEl.textContent = maxExtraits;
    numExtraitsInput.max = maxExtraits;
    if (parseInt(numExtraitsInput.value, 10) > maxExtraits) {
        numExtraitsInput.value = maxExtraits;
    }
}

async function init() {
    extraitsData = await loadExtraits();
    candidates = CANDIDATES
        .map(c => c.name)
        .filter(name => extraitsData[name] && extraitsData[name].length > 0);

    if (candidates.length === 0) {
        extraitText.textContent = "Aucun extrait trouvé. Vérifiez le dossier Extraits/.";
        return;
    }

    maxExtraits = computeMaxExtraits();

    numCandidatesEl.textContent = candidates.length;
    maxExtraitsEl.textContent = maxExtraits;
    numExtraitsInput.max = maxExtraits;
    numExtraitsInput.value = Math.min(5, maxExtraits);
    btnStart.disabled = false;
}

// --- Build quiz questions ---

function buildQuiz(count) {
    const withAllies = includeAlliesCheckbox.checked;
    quizQuestions = [];

    for (const c of CANDIDATES) {
        if (!candidates.includes(c.name)) continue;

        if (withAllies && c.ally && extraitsData[c.ally] && extraitsData[c.ally].length > 0) {
            const allyCount = count >= 3 ? Math.round(count * 0.2) : 0;
            const mainCount = count - allyCount;

            const mainShuffled = shuffle(extraitsData[c.name]);
            const allyShuffled = shuffle(extraitsData[c.ally]);

            for (let i = 0; i < mainCount; i++) {
                quizQuestions.push({ candidate: c.name, source: c.name, text: mainShuffled[i] });
            }
            for (let i = 0; i < allyCount; i++) {
                quizQuestions.push({ candidate: c.name, source: c.ally, text: allyShuffled[i] });
            }
        } else {
            const shuffled = shuffle(extraitsData[c.name]);
            for (let i = 0; i < count; i++) {
                quizQuestions.push({ candidate: c.name, source: c.name, text: shuffled[i] });
            }
        }
    }
    // Shuffle all questions together so candidates are mixed
    quizQuestions = shuffle(quizQuestions);
}

// --- Show current question ---

function showQuestion() {
    const total = quizQuestions.length;
    const pct = ((currentQuestion) / total) * 100;
    progressBar.style.width = pct + '%';
    progressText.textContent = `Question ${currentQuestion + 1} / ${total}`;
    extraitText.textContent = quizQuestions[currentQuestion].text;
}

// --- Record answer & advance ---

function recordAnswer(answer) {
    const q = quizQuestions[currentQuestion];
    answers.push({ candidate: q.candidate, source: q.source, text: q.text, answer });
    currentQuestion++;

    if (currentQuestion < quizQuestions.length) {
        showQuestion();
    } else {
        showResults();
    }
}

// --- Compute & show results ---

function showResults() {
    showScreen(screenResults);

    // Compute scores per candidate
    const scores = {};
    const counts = {};
    for (const c of candidates) {
        scores[c] = { priority: 0, not_priority: 0, against: 0 };
        counts[c] = 0;
    }
    for (const a of answers) {
        scores[a.candidate][a.answer]++;
        counts[a.candidate]++;
    }

    // Sort candidates by priority count descending
    const sorted = [...candidates].sort((a, b) =>
        scores[b].priority - scores[a].priority || scores[a].against - scores[b].against
    );
    const topScore = scores[sorted[0]].priority;

    // Render summary
    resultsSummary.innerHTML = '';
    const colors = { priority: '#27ae60', not_priority: '#95a5a6', against: '#e74c3c' };

    const withAllies = includeAlliesCheckbox.checked;
    const allyMap = {};
    for (const cd of CANDIDATES) {
        if (cd.ally) allyMap[cd.name] = cd.ally;
    }

    for (let i = 0; i < sorted.length; i++) {
        const c = sorted[i];
        const s = scores[c];
        const total = counts[c];
        const isTop = i === 0;

        const div = document.createElement('div');
        div.className = 'candidate-score' + (isTop ? ' top' : '');

        const pctPriority = total > 0 ? (s.priority / total * 100) : 0;
        const pctNotPriority = total > 0 ? (s.not_priority / total * 100) : 0;
        const pctAgainst = total > 0 ? (s.against / total * 100) : 0;

        const displayName = (withAllies && allyMap[c]) ? `${c} (+ ${allyMap[c]})` : c;

        div.innerHTML = `
            <div class="name">${isTop ? '&#9733; ' : ''}${displayName}</div>
            <div class="score-bar-bg">
                <div class="score-bar-fill" style="width: ${pctPriority}%; background: ${colors.priority};"></div>
            </div>
            <div class="score-text">
                <span style="color:${colors.priority}">Prioritaire : ${s.priority}</span> &middot;
                <span style="color:${colors.not_priority}">Pas prioritaire : ${s.not_priority}</span> &middot;
                <span style="color:${colors.against}">Surtout pas : ${s.against}</span>
            </div>
        `;
        resultsSummary.appendChild(div);
    }

    // Render detail
    resultsDetail.innerHTML = '';
    const answerLabels = {
        priority: "Prioritaire",
        not_priority: "Pas prioritaire",
        against: "Surtout pas"
    };

    for (const a of answers) {
        const div = document.createElement('div');
        const cssClass = a.answer.replace('_', '-');
        div.className = `detail-item ${cssClass}`;

        const sourceLine = (a.source !== a.candidate)
            ? `${a.source} (liste ${a.candidate})`
            : a.candidate;

        div.innerHTML = `
            <div class="detail-extrait">${a.text}</div>
            <div class="detail-meta">
                <span class="candidate-name">${sourceLine}</span> &middot;
                <span class="answer-label ${cssClass}">${answerLabels[a.answer]}</span>
            </div>
        `;
        resultsDetail.appendChild(div);
    }
}

// --- Event listeners ---

btnStart.addEventListener('click', () => {
    chosenCount = parseInt(numExtraitsInput.value, 10);
    if (isNaN(chosenCount) || chosenCount < 1) chosenCount = 1;
    if (chosenCount > maxExtraits) chosenCount = maxExtraits;

    currentQuestion = 0;
    answers = [];
    buildQuiz(chosenCount);
    showScreen(screenQuiz);
    showQuestion();
});

actionBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        recordAnswer(btn.dataset.answer);
    });
});

btnRestart.addEventListener('click', () => {
    currentQuestion = 0;
    answers = [];
    showScreen(screenWelcome);
});

numExtraitsInput.addEventListener('input', () => {
    const v = parseInt(numExtraitsInput.value, 10);
    if (v > maxExtraits) numExtraitsInput.value = maxExtraits;
    if (v < 1) numExtraitsInput.value = 1;
});

includeAlliesCheckbox.addEventListener('change', () => {
    updateMaxExtraits();
});

// --- Start ---
init();
