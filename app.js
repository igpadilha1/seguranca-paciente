/**
 * Plataforma de Segurança do Paciente - RHP
 * Core Logic & State Management
 */

// --- Global State ---
const state = {
    currentView: 'login',
    matricula: '',
    scenario: null,
    score: 0,
    startTime: 0,
    foundRisks: [],
    quizStep: 0,
    quizResults: [],
    timerInterval: null,
    stats: JSON.parse(localStorage.getItem('rhp_stats')) || [
        { matricula: '9876', date: '2026-03-25', score: 85, time: 54, risks: ['fall', 'meds'], rank: 'Praticante Consciente' },
        { matricula: '5432', date: '2026-03-26', score: 40, time: 88, risks: ['id'], rank: 'Iniciante em Segurança' },
        { matricula: '1122', date: '2026-03-27', score: 70, time: 62, risks: ['fall', 'id', 'waste'], rank: 'Praticante Consciente' },
        { matricula: '7777', date: '2026-03-28', score: 95, time: 42, risks: ['fall', 'meds', 'id', 'alarm', 'waste'], rank: 'Especialista em Segurança' },
        { matricula: '3322', date: '2026-03-29', score: 60, time: 75, risks: ['meds', 'waste'], rank: 'Praticante Consciente' }
    ],
    completedScenarios: [],
    devMode: false
};

// --- Content Data ---
const SCENARIOS = {
    uti: {
        id: 'uti',
        title: 'UTI - Unidade de Terapia Intensiva',
        img: 'assets/uti.png',
        risks: [
            { id: 'fall', name: 'Grade da cama abaixada', class: 'Circunstância de Risco', impact: 'Pode causar a queda do paciente com fraturas ou lesões graves.', x: 43.6, y: 87.9, w: 10, h: 10 },
            { id: 'meds', name: 'Seringa sem identificação', class: 'Quase Falha', impact: 'Você identificou antes de administrar, parabéns!', x: 80.2, y: 81.0, w: 10, h: 10 },
            { id: 'id', name: 'Paciente sem pulseira', class: 'Circunstância de Risco', impact: 'Impede a verificação correta do paciente, levando a erros em qualquer procedimento.', x: 27.2, y: 81.0, w: 10, h: 10 },
            { id: 'waste', name: 'Descarpack superlotado', class: 'Circunstância de Risco', impact: 'Risco altíssimo de acidente com material perfurocortante para a equipe assistencial.', x: 86.7, y: 43.9, w: 10, h: 10 },
            { id: 'alarm', name: 'Alarmes desativados', class: 'Circunstância de Risco', impact: 'Retarda a resposta a um evento crítico (parada respiratória, etc.), aumentando o dano.', x: 55.2, y: 6.8, w: 10, h: 10 }
        ]
    },
    ward: {
        id: 'ward',
        title: 'Enfermaria de Internação',
        img: 'assets/ward.png',
        risks: [
            { id: 'floor', name: 'Chão molhado sem placa', class: 'Circunstância de Risco', impact: 'Quedas de pacientes em reabilitação ou de colaboradores, causando lesões osteomusculares.', x: 34.3, y: 95.0, w: 10, h: 10 },
            { id: 'allergy', name: 'Falta de pulseira de alergia', class: 'Quase Falha', impact: 'Administração acidental de substâncias alérgenas conhecidas, causando reações severas.', x: 16.5, y: 65.7, w: 10, h: 10 },
            { id: 'obstruction', name: 'Suporte de soro no caminho', class: 'Circunstância de Risco', impact: 'Dificulta a passagem em emergências e pode causar tropeços de pacientes em deambulação.', x: 55.5, y: 88.9, w: 10, h: 10 },
            { id: 'bin', name: 'Lixo infectante transbordando', class: 'Circunstância de Risco', impact: 'Proliferação de microrganismos e maior risco de infecção hospitalar cruzada.', x: 73.2, y: 44.6, w: 10, h: 10 },
            { id: 'mess', name: 'Mesa com resíduos', class: 'Circunstância de Risco', impact: 'Contaminação de materiais limpos e dieta do paciente, além de atuar como reservatório de bactérias.', x: 89.2, y: 76.2, w: 10, h: 10 }
        ]
    }
};

const QUIZ_QUESTIONS = [
    {
        q: 'Qual a Meta Internacional nº 1 de Segurança do Paciente?',
        options: ['Identificar corretamente o paciente', 'Melhorar a higiene das mãos', 'Aumentar a segurança dos medicamentos', 'Segurança Cirúrgica'],
        correct: 0,
        rationale: 'A identificação correta é a base para qualquer cuidado seguro, evitando trocas de procedimentos e medicações.'
    },
    {
        q: 'O que se entende por "Near Miss" (Quase Falha)?',
        options: ['Um erro que causou dano leve', 'Um erro que não atingiu o paciente por ter sido interceptado', 'Uma complicação inevitável', 'Um evento que causou a morte do paciente'],
        correct: 1,
        rationale: 'O Near Miss é uma oportunidade de ouro para aprender e fechar brechas nos processos sem que ninguém sofra o dano.'
    },
    {
        q: 'Qual a principal e mais barata barreira para prevenir Infecção Relacionada à Assistência (IRAS)?',
        options: ['Uso de luvas estéreis', 'Antibioticoprofilaxia', 'Higienização das mãos', 'Limpeza do ar condicionado'],
        correct: 2,
        rationale: 'A lavagem correta das mãos antes e após contato com o paciente reduz drasticamente a transmissão cruzada de patógenos.'
    },
    {
        q: 'Segundo o Protocolo de Segurança na Prescrição, o que não pode faltar na identificação de um injetável?',
        options: ['Apenas o nome do paciente', 'Via de administração, dose e nome completo do paciente', 'Apenas o nome do medicamento', 'Assinatura do médico em todas as ampolas'],
        correct: 1,
        rationale: 'A identificação completa evita erros de administração que podem atingir o paciente como eventos adversos graves.'
    },
    {
        q: 'Qual ação é prioritária após a queda de um paciente na unidade?',
        options: ['Esconder o fato da chefia', 'Anotar em prontuário, avaliar sinais vitais e notificar o evento', 'Colocar o paciente de castigo na cama', 'Apenas ignorar se não houve fratura visível'],
        correct: 1,
        rationale: 'A transparência e a avaliação clínica imediata são essenciais para mitigar danos e prevenir novas ocorrências.'
    }
];

const LIBRARY_VIDEOS = [
    { title: 'Gerenciamento de Risco', desc: 'Episódio 6: Protocolos e Práticas.', thumb: 'assets/thumb_risco.png', src: 'assets/GERENCIAMENTO_DE_RISCO_EP_6_LOW.mp4' },
    { title: 'Segurança em Hemodiálise', desc: 'Cuidados críticos e monitoramento.', thumb: 'assets/thumb_hemodialise.png', src: 'assets/HEMODIALISE_LOW.mp4' },
    { title: 'Protocolos em Radioterapia', desc: 'Segurança e precisão no tratamento.', thumb: 'assets/thumb_radioterapia.png', src: 'assets/RADIOTERAPIA_LOW.mp4' },
    { title: 'Prevenção de Fístula', desc: 'Manejo e prevenção de rompimento.', thumb: 'assets/thumb_fistula.png', src: 'assets/ROMPIMENTO_DE_FSTOLA_LOW.mp4' }
];

// --- Core Functions ---

function init() {
    try {
        lucide.createIcons();
    } catch (e) {
        console.error("Erro ao carregar Lucide Icons:", e);
    }
    
    try {
        bindEvents();
    } catch (e) {
        console.error("Erro ao vincular eventos:", e);
    }
    
    renderView('login');
}

function bindEvents() {
    // Login
    document.getElementById('btn-login').addEventListener('click', handleLogin);
    document.getElementById('btn-admin-access').addEventListener('click', () => {
        document.getElementById('modal-admin-login').classList.remove('hidden');
    });

    // Admin Login Logic
    document.getElementById('btn-close-admin-login').addEventListener('click', () => {
        document.getElementById('modal-admin-login').classList.add('hidden');
    });
    document.getElementById('btn-admin-login-submit').addEventListener('click', handleAdminLogin);

    // Scenario Selection
    document.getElementById('select-uti').addEventListener('click', () => startScenario('uti'));
    document.getElementById('select-ward').addEventListener('click', () => startScenario('ward'));

    // Risk Feedback
    document.getElementById('btn-close-feedback').addEventListener('click', () => {
        document.getElementById('modal-risk-feedback').classList.add('hidden');
        checkScenarioCompletion();
    });

    // Restart Scenario
    document.getElementById('game-restart-btn').addEventListener('click', () => {
        if (confirm('Deseja recomeçar este cenário? Seu progresso atual será perdido.')) {
            startScenario(state.scenario.id);
        }
    });

    // Library
    document.getElementById('btn-library-home').addEventListener('click', () => renderView('library'));
    document.getElementById('btn-back-library').addEventListener('click', () => renderView('login'));
    
    // Notification
    document.querySelectorAll('.btn-notify-ext').forEach(btn => {
        btn.addEventListener('click', handleExternalNotification);
    });

    // Quiz
    document.getElementById('btn-next-quiz').addEventListener('click', nextQuizStep);
    document.getElementById('btn-back-selection-quiz').addEventListener('click', () => {
        if (confirm('Deseja voltar para a seleção de cenários? Seu progresso no quiz será perdido.')) {
            updateSelectionState();
            renderView('selection');
        }
    });

    // Results
    const btnResultsLib = document.getElementById('btn-go-library-results');
    if (btnResultsLib) {
        btnResultsLib.addEventListener('click', () => {
            console.log("Clicado em Acessar Conteúdos (Resultados)");
            renderView('library');
        });
    }

    const btnRestart = document.getElementById('btn-restart');
    if (btnRestart) btnRestart.addEventListener('click', () => location.reload());

    // Admin
    const btnResetData = document.getElementById('btn-reset-data');
    if (btnResetData) btnResetData.addEventListener('click', handleResetData);

    const btnLogout = document.getElementById('btn-logout-admin');
    if (btnLogout) btnLogout.addEventListener('click', () => renderView('login'));
    
    const btnExport = document.getElementById('btn-export-excel');
    if (btnExport) btnExport.addEventListener('click', exportToExcel);

    // Enter Key Support
    document.getElementById('input-matricula')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleLogin();
    });
    document.getElementById('input-admin-pass')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') handleAdminLogin();
    });

    // Video Player
    const btnCloseVideo = document.getElementById('btn-close-video');
    if (btnCloseVideo) {
        btnCloseVideo.addEventListener('click', () => {
            const player = document.getElementById('main-video-player');
            player.pause();
            player.src = '';
            document.getElementById('modal-video-player').classList.add('hidden');
        });
    }

    // --- Dev Helper: Coordinate Picker ---
    const sceneContainer = document.getElementById('scene-container');
    if (sceneContainer) {
        sceneContainer.addEventListener('click', (e) => {
            if (state.devMode) {
                const rect = e.currentTarget.getBoundingClientRect();
                const x = (((e.clientX - rect.left) / rect.width) * 100).toFixed(1);
                const y = (((e.clientY - rect.top) / rect.height) * 100).toFixed(1);
                
                const result = `x: ${x}, y: ${y}, w: 10, h: 10`;
                console.log("Coordenadas detectadas:", result);

                let coordBox = document.getElementById('dev-coord-box');
                if (!coordBox) {
                    coordBox = document.createElement('div');
                    coordBox.id = 'dev-coord-box';
                    coordBox.className = 'fixed bottom-4 left-4 bg-black/80 text-white p-6 rounded-2xl z-[200] shadow-2xl border border-white/20 animate-fade-in max-w-xs';
                    document.body.appendChild(coordBox);
                }

                coordBox.innerHTML = `
                    <div class="flex justify-between items-start mb-4">
                        <p class="text-[10px] font-bold uppercase tracking-widest text-rhp-gold">Coordenadas</p>
                        <button onclick="this.parentElement.parentElement.remove()" class="text-white/40 hover:text-white transition-colors">
                            <i data-lucide="x" class="w-4 h-4"></i>
                        </button>
                    </div>
                    <div class="bg-white/10 p-3 rounded-lg mb-4">
                        <code id="coord-text" class="text-sm font-mono break-all text-rhp-gold block">${result}</code>
                    </div>
                    <button onclick="navigator.clipboard.writeText('${result}'); alert('Copiado!')" class="w-full bg-rhp-green hover:bg-green-700 text-white font-bold py-2 rounded-xl text-xs transition-all">
                        Copiar Coordenadas
                    </button>
                `;
                lucide.createIcons();
            }
        });
    }
}

// --- Navigation & Views ---

window.renderView = function(viewName) {
    console.log("Tentando renderizar view:", viewName);
    const viewEl = document.getElementById(`view-${viewName}`);
    if (!viewEl) {
        console.error("View não encontrada:", `view-${viewName}`);
        return;
    }
    
    document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
    viewEl.classList.remove('hidden');
    state.currentView = viewName;
    
    if (viewName === 'login') {
        document.getElementById('user-info').classList.add('hidden');
    } else {
        document.getElementById('user-info').classList.remove('hidden');
    }
    
    if (viewName === 'admin') {
        try { renderAdminDashboard(); } catch(e) { console.error(e); }
    }
    if (viewName === 'library') {
        try { renderLibrary(); } catch(e) { console.error(e); }
    }
}

function renderLibrary() {
    console.log("Renderizando Biblioteca...");
    const container = document.getElementById('library-grid');
    if (!container) {
        console.error("Container 'library-grid' não encontrado!");
        return;
    }
    container.innerHTML = '';
    
    LIBRARY_VIDEOS.forEach(vid => {
        const div = document.createElement('div');
        div.className = 'bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-100 group cursor-pointer';
        div.innerHTML = `
            <div class="aspect-video bg-gray-200 relative flex items-center justify-center overflow-hidden">
                <img src="${vid.thumb}" class="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
                <div class="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-all"></div>
                <i data-lucide="play" class="w-12 h-12 text-white relative z-10 drop-shadow-lg"></i>
            </div>
            <div class="p-6">
                <h4 class="font-bold text-gray-800 mb-1">${vid.title}</h4>
                <p class="text-xs text-gray-500">${vid.desc}</p>
            </div>
        `;
        div.onclick = () => {
            const modal = document.getElementById('modal-video-player');
            const player = document.getElementById('main-video-player');
            document.getElementById('video-player-title').textContent = vid.title;
            document.getElementById('video-player-desc').textContent = vid.desc;
            player.src = vid.src;
            modal.classList.remove('hidden');
            player.play();
        };
        container.appendChild(div);
    });
    lucide.createIcons();
}

// --- Handler Logic ---

function handleLogin() {
    const matricula = document.getElementById('input-matricula').value.trim();
    if (!matricula) {
        alert('Por favor, informe sua matrícula.');
        return;
    }
    state.matricula = matricula;
    state.completedScenarios = []; // Reset progress on login
    document.getElementById('current-matricula').textContent = matricula;
    renderView('selection');
}

function handleExternalNotification() {
    alert('IMPORTANTE: Para acessar este site você precisa estar conectado à rede de internet do hospital.');
    window.open('https://registroocorrencia.rhp.com.br/', '_blank');
}

function handleAdminLogin() {
    const pass = document.getElementById('input-admin-pass').value;
    if (pass === 'gr2025') {
        document.getElementById('modal-admin-login').classList.add('hidden');
        renderView('admin');
    } else {
        alert('Senha administrativa incorreta.');
    }
}

// --- Game Logic ---

function startScenario(key) {
    state.scenario = SCENARIOS[key];
    state.foundRisks = [];
    state.score = 0;
    state.startTime = Date.now();
    
    document.getElementById('scenario-title').textContent = state.scenario.title;
    document.getElementById('scene-img').src = state.scenario.img;
    document.getElementById('found-count').textContent = '0';
    
    renderHotspots();
    startTimer();
    renderView('game');
}

function renderHotspots() {
    const overlay = document.getElementById('hotspots-overlay');
    overlay.innerHTML = '';
    
    state.scenario.risks.forEach(risk => {
        const hotspot = document.createElement('div');
        hotspot.className = 'hotspot absolute';
        hotspot.style.left = `${risk.x}%`;
        hotspot.style.top = `${risk.y}%`;
        hotspot.style.width = `${risk.w}%`;
        hotspot.style.height = `${risk.h}%`;
        
        hotspot.addEventListener('click', () => identifyRisk(risk, hotspot));
        overlay.appendChild(hotspot);
    });
}

function identifyRisk(risk, el) {
    if (state.foundRisks.includes(risk.id)) return;
    
    state.foundRisks.push(risk.id);
    state.score += 10;
    el.classList.add('found');
    document.getElementById('found-count').textContent = state.foundRisks.length;
    
    showRiskFeedback(risk);
}

function showRiskFeedback(risk) {
    document.getElementById('feedback-risk-name').textContent = risk.name;
    document.getElementById('feedback-class').textContent = risk.class;
    document.getElementById('feedback-impact').textContent = risk.impact;
    
    const accent = document.getElementById('feedback-accent');
    const container = document.getElementById('feedback-icon-container');
    
    accent.className = 'absolute top-0 left-0 w-full h-2';
    container.className = 'flex items-center justify-center w-16 h-16 rounded-2xl mb-6';
    
    if (risk.class.includes('Circunstância')) {
        accent.classList.add('warning');
        container.classList.add('bg-amber-100');
        container.innerHTML = '<i data-lucide="alert-triangle" class="text-amber-600"></i>';
    } else {
        accent.classList.add('danger');
        container.classList.add('bg-red-100');
        container.innerHTML = '<i data-lucide="cross" class="text-red-600"></i>';
    }
    
    lucide.createIcons();
    document.getElementById('modal-risk-feedback').classList.remove('hidden');
}

function startTimer() {
    let timeLeft = 60;
    const timerEl = document.getElementById('game-timer');
    timerEl.classList.remove('critical');
    
    if (state.timerInterval) clearInterval(state.timerInterval);
    
    state.timerInterval = setInterval(() => {
        timeLeft--;
        timerEl.textContent = timeLeft;
        
        if (timeLeft <= 10) timerEl.classList.add('critical');
        
        if (timeLeft <= 0) {
            clearInterval(state.timerInterval);
            alert('Tempo esgotado! Vamos ao Quiz.');
            startQuiz();
        }
    }, 1000);
}

function checkScenarioCompletion() {
    if (state.foundRisks.length === state.scenario.risks.length) {
        clearInterval(state.timerInterval);
        
        if (!state.completedScenarios.includes(state.scenario.id)) {
            state.completedScenarios.push(state.scenario.id);
        }

        const allScenarios = Object.keys(SCENARIOS);
        const allDone = state.completedScenarios.length === allScenarios.length;
        
        setTimeout(() => {
            if (allDone) {
                alert('Excelente! Você identificou todos os riscos nos dois cenários. Iniciaremos o Quiz final agora.');
                startQuiz();
            } else {
                const nextId = allScenarios.find(id => !state.completedScenarios.includes(id));
                alert('Cenário concluído! Direcionando automaticamente para o próximo ambiente...');
                startScenario(nextId);
            }
        }, 1500);
    }
}

function updateSelectionState() {
    const utiCard = document.getElementById('select-uti');
    const wardCard = document.getElementById('select-ward');
    
    if (state.completedScenarios.includes('uti')) {
        utiCard.classList.add('opacity-50', 'pointer-events-none');
        utiCard.querySelector('p').textContent = '✅ Concluído';
    } else {
        utiCard.classList.remove('opacity-50', 'pointer-events-none');
        utiCard.querySelector('p').textContent = 'Unidade de Terapia Intensiva';
    }

    if (state.completedScenarios.includes('ward')) {
        wardCard.classList.add('opacity-50', 'pointer-events-none');
        wardCard.querySelector('p').textContent = '✅ Concluído';
    } else {
        wardCard.classList.remove('opacity-50', 'pointer-events-none');
        wardCard.querySelector('p').textContent = 'Unidade de Internação';
    }
}

// --- Quiz Logic ---

function startQuiz() {
    state.quizStep = 0;
    state.quizResults = [];
    renderQuiz();
    renderView('quiz');
}

function renderQuiz() {
    const question = QUIZ_QUESTIONS[state.quizStep];
    document.getElementById('quiz-page').textContent = state.quizStep + 1;
    document.getElementById('quiz-progress-bar').style.width = `${(state.quizStep + 1) * 20}%`;
    document.getElementById('quiz-question').textContent = question.q;
    document.getElementById('quiz-feedback').classList.add('hidden');
    
    const optionsCont = document.getElementById('quiz-options');
    optionsCont.innerHTML = '';
    
    question.options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.className = 'quiz-option bg-white border-2 border-gray-100 p-5 rounded-2xl font-bold text-gray-700 shadow-sm';
        btn.innerHTML = `<span class="bg-gray-100 w-8 h-8 rounded-lg flex items-center justify-center">${String.fromCharCode(65 + idx)}</span> ${opt}`;
        
        btn.onclick = () => selectOption(idx, btn);
        optionsCont.appendChild(btn);
    });
}

function selectOption(idx, btn) {
    const question = QUIZ_QUESTIONS[state.quizStep];
    const isCorrect = idx === question.correct;
    
    // Disable all options
    document.querySelectorAll('.quiz-option').forEach(b => b.disabled = true);
    
    if (isCorrect) {
        btn.classList.add('correct');
        state.score += 10;
        document.getElementById('quiz-feedback-text').textContent = '✅ Resposta Correta!';
        document.getElementById('quiz-feedback-text').className = 'font-bold text-lg mb-2 text-emerald-600';
    } else {
        btn.classList.add('wrong');
        document.getElementById('quiz-feedback-text').textContent = '❌ Ops, não foi dessa vez.';
        document.getElementById('quiz-feedback-text').className = 'font-bold text-lg mb-2 text-red-600';
    }
    
    document.getElementById('quiz-rationale').textContent = question.rationale;
    document.getElementById('quiz-feedback').classList.remove('hidden');
}

function nextQuizStep() {
    state.quizStep++;
    if (state.quizStep < QUIZ_QUESTIONS.length) {
        renderQuiz();
    } else {
        finalizeResults();
    }
}

// --- Results Logic ---

function finalizeResults() {
    const totalTime = Math.floor((Date.now() - state.startTime) / 1000);
    const finalScore = state.score;
    
    document.getElementById('final-score').textContent = finalScore;
    document.getElementById('final-time').textContent = `${totalTime}s`;
    
    let rank = 'Iniciante em Segurança';
    let badge = 'Iniciante';
    if (finalScore >= 90) { rank = 'Especialista em Segurança'; badge = 'Especialista'; }
    else if (finalScore >= 60) { rank = 'Praticante Consciente'; badge = 'Praticante'; }
    
    document.getElementById('result-badge').textContent = rank;
    
    // Save to Local DB
    const registration = {
        matricula: state.matricula,
        date: new Date().toISOString().split('T')[0],
        score: finalScore,
        time: totalTime,
        risks: state.foundRisks,
        rank: badge
    };
    state.stats.push(registration);
    localStorage.setItem('rhp_stats', JSON.stringify(state.stats));
    
    renderView('results');
}

// --- Admin Dashboard Logic ---

function renderAdminDashboard() {
    const users = state.stats;
    document.getElementById('admin-total-users').textContent = users.length;
    
    const avgScore = Math.round(users.reduce((acc, u) => acc + u.score, 0) / users.length);
    document.getElementById('admin-avg-score').textContent = `${avgScore}%`;
    
    const avgTime = Math.round(users.reduce((acc, u) => acc + u.time, 0) / users.length);
    document.getElementById('admin-avg-time').textContent = `${avgTime}s`;
    
    // Find top missed risk
    const riskCounts = {};
    users.forEach(u => {
        u.risks.forEach(r => {
            riskCounts[r] = (riskCounts[r] || 0) + 1;
        });
    });
    // This is simple mock logic - in reality compare with total possible
    document.getElementById('admin-top-missed').textContent = 'Faltas de Identificação (32%)';

    renderCharts(users);
    renderInsights(users);
}

function renderCharts(users) {
    const ctxRisks = document.getElementById('chart-risks').getContext('2d');
    const ctxRank = document.getElementById('chart-rank').getContext('2d');
    
    // Destroy existing charts if any
    if (window.riskChart) window.riskChart.destroy();
    if (window.rankChart) window.rankChart.destroy();
    
    window.riskChart = new Chart(ctxRisks, {
        type: 'bar',
        data: {
            labels: ['Identificação', 'Medicação', 'Queda', 'Perfuro', 'Alarme'],
            datasets: [{
                label: '% de Identificação',
                data: [85, 42, 78, 90, 35],
                backgroundColor: '#006838',
                borderRadius: 8
            }]
        },
        options: { responsive: true, plugins: { legend: { display: false } } }
    });
    
    const rankData = {
        'Especialista': users.filter(u => u.rank === 'Especialista').length,
        'Praticante': users.filter(u => u.rank === 'Praticante').length,
        'Iniciante': users.filter(u => u.rank === 'Iniciante').length
    };

    window.rankChart = new Chart(ctxRank, {
        type: 'doughnut',
        data: {
            labels: Object.keys(rankData),
            datasets: [{
                data: Object.values(rankData),
                backgroundColor: ['#006838', '#d4af37', '#c1272d'],
                borderWidth: 0
            }]
        },
        options: { responsive: true, cutout: '70%', plugins: { legend: { position: 'bottom' } } }
    });
}

function renderInsights(users) {
    const container = document.getElementById('admin-insights-container');
    container.innerHTML = '';
    
    const insights = [
        { title: 'Déficit em Medicação', text: 'Baixa identificação de riscos relacionados a rótulos de seringas. Sugere-se treinamento prático.', color: 'red' },
        { title: 'Cultura de Notificação', text: '80% dos usuários entendem a natureza não punitiva, fortalecendo a segurança.', color: 'green' }
    ];
    
    insights.forEach(ins => {
        const div = document.createElement('div');
        div.className = `p-4 rounded-2xl bg-gray-800 border-l-4 border-rhp-${ins.color}`;
        div.innerHTML = `<h6 class="font-bold text-rhp-${ins.color} mb-1">${ins.title}</h6><p class="text-xs text-gray-400">${ins.text}</p>`;
        container.appendChild(div);
    });
}

function exportToExcel() {
    const ws = XLSX.utils.json_to_sheet(state.stats);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Participantes");
    XLSX.writeFile(wb, "Relatorio_Seguranca_Paciente.xlsx");
}

function handleResetData() {
    if (confirm('ATENÇÃO: Isso irá apagar permanentemente todas as respostas e estatísticas colhidas. Deseja continuar?')) {
        state.stats = [];
        localStorage.removeItem('rhp_stats');
        alert('Todos os dados foram resetados com sucesso.');
        renderAdminDashboard();
    }
}

// Start
init();
