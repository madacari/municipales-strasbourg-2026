// --- Data loading ---

const EXTRAITS_FILES = ['Barseghian', 'Trautmann', 'Vetter'];

async function loadExtraits() {
    const data = {};
    for (const name of EXTRAITS_FILES) {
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
let candidates = [];
let maxExtraits = 0;
let chosenCount = 0;
let quizQuestions = []; // { candidate, text, index }
let currentQuestion = 0;
let answers = []; // { candidate, text, answer }

// --- DOM refs ---

const screenWelcome = document.getElementById('screen-welcome');
const screenQuiz = document.getElementById('screen-quiz');
const screenResults = document.getElementById('screen-results');

const numCandidatesEl = document.getElementById('num-candidates');
const maxExtraitsEl = document.getElementById('max-extraits');
const numExtraitsInput = document.getElementById('num-extraits');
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

async function init() {
    extraitsData = await loadExtraits();
    candidates = Object.keys(extraitsData).filter(c => extraitsData[c].length > 0);

    if (candidates.length === 0) {
        extraitText.textContent = "Aucun extrait trouvé. Vérifiez le dossier Extraits/.";
        return;
    }

    maxExtraits = Math.min(...candidates.map(c => extraitsData[c].length));

    numCandidatesEl.textContent = candidates.length;
    maxExtraitsEl.textContent = maxExtraits;
    numExtraitsInput.max = maxExtraits;
    numExtraitsInput.value = Math.min(5, maxExtraits);
    btnStart.disabled = false;
}

// --- Build quiz questions ---

function buildQuiz(count) {
    quizQuestions = [];
    for (const candidate of candidates) {
        const shuffled = shuffle(extraitsData[candidate]);
        for (let i = 0; i < count; i++) {
            quizQuestions.push({ candidate, text: shuffled[i] });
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
    answers.push({ candidate: q.candidate, text: q.text, answer });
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
        scores[c] = { agree: 0, neutral: 0, disagree: 0 };
        counts[c] = 0;
    }
    for (const a of answers) {
        scores[a.candidate][a.answer]++;
        counts[a.candidate]++;
    }

    // Sort candidates by agree count descending
    const sorted = [...candidates].sort((a, b) => scores[b].agree - scores[a].agree);
    const topScore = scores[sorted[0]].agree;

    // Render summary
    resultsSummary.innerHTML = '';
    const colors = { agree: '#27ae60', neutral: '#95a5a6', disagree: '#e74c3c' };

    for (let i = 0; i < sorted.length; i++) {
        const c = sorted[i];
        const s = scores[c];
        const total = counts[c];
        const isTop = i === 0;

        const div = document.createElement('div');
        div.className = 'candidate-score' + (isTop ? ' top' : '');

        const pctAgree = total > 0 ? (s.agree / total * 100) : 0;
        const pctNeutral = total > 0 ? (s.neutral / total * 100) : 0;
        const pctDisagree = total > 0 ? (s.disagree / total * 100) : 0;

        div.innerHTML = `
            <div class="name">${isTop ? '&#9733; ' : ''}${c}</div>
            <div class="score-bar-bg">
                <div class="score-bar-fill" style="width: ${pctAgree}%; background: ${colors.agree};"></div>
            </div>
            <div class="score-text">
                <span style="color:${colors.agree}">J'adhère : ${s.agree}</span> &middot;
                <span style="color:${colors.neutral}">NSP : ${s.neutral}</span> &middot;
                <span style="color:${colors.disagree}">N'adhère pas : ${s.disagree}</span>
            </div>
        `;
        resultsSummary.appendChild(div);
    }

    // Render detail
    resultsDetail.innerHTML = '';
    const answerLabels = {
        agree: "J'adhère",
        neutral: "Ne se prononce pas",
        disagree: "Je n'adhère pas"
    };

    for (const a of answers) {
        const div = document.createElement('div');
        div.className = `detail-item ${a.answer}`;
        div.innerHTML = `
            <div class="detail-extrait">${a.text}</div>
            <div class="detail-meta">
                <span class="candidate-name">${a.candidate}</span> &middot;
                <span class="answer-label ${a.answer}">${answerLabels[a.answer]}</span>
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

// --- Start ---
init();
