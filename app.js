/**
 * Techmaze Event Portal - Main Application
 * Enhanced with motherboard theme and robot greeting
 */

// ============================================
// CONSTANTS & CONFIGURATION
// ============================================

const CONFIG = {
    SECTION_DURATION: 3600, // 1 hour in seconds
    WARNING_TIME: 600, // 10 minutes
    DANGER_TIME: 60, // 1 minute
    AUTOSAVE_DELAY: 1000, // 1 second
    STORAGE_KEYS: {
        PARTICIPANT: 'techmaze_participant',
        SECTIONS: 'techmaze_sections',
        DECODE_ANSWERS: 'techmaze_decode_answers',
        SCULPTORS_DATA: 'techmaze_sculptors',
        CODECRAFTER_DATA: 'techmaze_codecrafter',
        DB_NAME: 'TechmazeDB',
        DB_VERSION: 1
    }
};

// Cipher challenges with answers
const CIPHER_CHALLENGES = [
    {
        id: 1,
        cipherText: 'KHOOR ZRUOG',
        type: 'Caesar Cipher (Shift +3)',
        hint: 'Shift each letter back by 3 positions in the alphabet',
        answer: 'hello world'
    },
    {
        id: 2,
        cipherText: 'ZHYO ZMWV',
        type: 'Atbash Cipher',
        hint: 'A=Z, B=Y, C=X... reverse the alphabet',
        answer: 'easy task'
    },
    {
        id: 3,
        cipherText: 'SGVsbG8gV29ybGQ=',
        type: 'Base64',
        hint: 'Common encoding for web data, ends with = or ==',
        answer: 'hello world'
    },
    {
        id: 4,
        cipherText: '.... . .-.. .-.. --- / .-- --- .-. .-.. -..',
        type: 'Morse Code',
        hint: 'Dots and dashes, / separates words',
        answer: 'hello world'
    },
    {
        id: 5,
        cipherText: 'dlrow olleh',
        type: 'Reverse Cipher',
        hint: 'Read it backwards',
        answer: 'hello world'
    },
    {
        id: 6,
        cipherText: 'URYYB JBEYQ',
        type: 'ROT13',
        hint: 'Rotate 13 positions (half the alphabet)',
        answer: 'hello world'
    },
    {
        id: 7,
        cipherText: 'HLOEL OWRLD',
        type: 'Rail Fence (2 rails)',
        hint: 'Read every other letter starting from first',
        answer: 'hello world'
    },
    {
        id: 8,
        cipherText: 'IFMMP XPSME',
        type: 'Caesar Cipher (Shift +1)',
        hint: 'Shift each letter back by 1 position',
        answer: 'hello world'
    }
];

// Code parts for Codecrafter (placeholder Python code)
const CODE_PARTS = [
    'def main():',
    '    print("Welcome to Techmaze!")',
    '    planets = [',
    '        "Mercury", "Venus", "Earth", "Mars",',
    '        "Jupiter", "Saturn", "Uranus", "Neptune"',
    '    ]',
    '    for planet in planets:',
    '        print(f"Planet: {planet}")',
    '    print("Solar System Complete!")',
    '    return 0',
    'main()'
];

// ============================================
// INDEXEDDB HELPER
// ============================================

class IndexedDBHelper {
    constructor() {
        this.db = null;
    }

    async open() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(CONFIG.STORAGE_KEYS.DB_NAME, CONFIG.STORAGE_KEYS.DB_VERSION);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve(this.db);
            };
            
            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                
                if (!db.objectStoreNames.contains('sculptors')) {
                    db.createObjectStore('sculptors', { keyPath: 'id' });
                }
                if (!db.objectStoreNames.contains('codecrafter')) {
                    db.createObjectStore('codecrafter', { keyPath: 'id' });
                }
            };
        });
    }

    async saveFile(storeName, id, file) {
        if (!this.db) await this.open();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            
            const reader = new FileReader();
            reader.onload = () => {
                const data = {
                    id,
                    file: reader.result,
                    fileName: file.name,
                    fileType: file.type,
                    fileSize: file.size,
                    timestamp: Date.now()
                };
                
                const request = store.put(data);
                request.onsuccess = () => resolve(data);
                request.onerror = () => reject(request.error);
            };
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
        });
    }

    async getFile(storeName, id) {
        if (!this.db) await this.open();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.get(id);
            
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async deleteFile(storeName, id) {
        if (!this.db) await this.open();
        
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.delete(id);
            
            request.onsuccess = () => resolve();
            request.onerror = () => reject(request.error);
        });
    }
}

const dbHelper = new IndexedDBHelper();

// ============================================
// STORAGE HELPERS
// ============================================

const Storage = {
    get(key) {
        try {
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : null;
        } catch (e) {
            console.error('Error reading from localStorage:', e);
            return null;
        }
    },

    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
            return true;
        } catch (e) {
            console.error('Error writing to localStorage:', e);
            return false;
        }
    },

    remove(key) {
        try {
            localStorage.removeItem(key);
            return true;
        } catch (e) {
            console.error('Error removing from localStorage:', e);
            return false;
        }
    },

    clear() {
        try {
            localStorage.clear();
            return true;
        } catch (e) {
            console.error('Error clearing localStorage:', e);
            return false;
        }
    }
};

// ============================================
// TIMER MANAGER
// ============================================

class TimerManager {
    constructor() {
        this.timers = {};
        this.intervals = {};
    }

    startTimer(sectionId, duration) {
        const endTime = Date.now() + (duration * 1000);
        
        const sectionData = {
            status: 'running',
            duration: duration,
            endTime: endTime,
            startTime: Date.now()
        };
        
        this.updateSectionData(sectionId, sectionData);
        this.runTimer(sectionId);
        
        return sectionData;
    }

    runTimer(sectionId) {
        if (this.intervals[sectionId]) {
            clearInterval(this.intervals[sectionId]);
        }

        const update = () => {
            const sectionData = this.getSectionData(sectionId);
            if (!sectionData || sectionData.status !== 'running') {
                this.stopTimer(sectionId);
                return;
            }

            const remaining = Math.max(0, sectionData.endTime - Date.now());
            const remainingSeconds = Math.floor(remaining / 1000);
            
            this.updateTimerDisplay(sectionId, remainingSeconds);
            
            if (remaining <= 0) {
                this.completeSection(sectionId);
            } else if (remainingSeconds <= CONFIG.DANGER_TIME) {
                this.setTimerWarning(sectionId, 'danger');
            } else if (remainingSeconds <= CONFIG.WARNING_TIME) {
                this.setTimerWarning(sectionId, 'warning');
            }
        };

        update();
        this.intervals[sectionId] = setInterval(update, 1000);
    }

    stopTimer(sectionId) {
        if (this.intervals[sectionId]) {
            clearInterval(this.intervals[sectionId]);
            delete this.intervals[sectionId];
        }
    }

    resumeTimer(sectionId) {
        const sectionData = this.getSectionData(sectionId);
        if (sectionData && sectionData.status === 'running') {
            this.runTimer(sectionId);
        }
    }

    completeSection(sectionId) {
        this.stopTimer(sectionId);
        
        const sectionData = this.getSectionData(sectionId);
        if (sectionData) {
            sectionData.status = 'completed';
            sectionData.endTime = Date.now();
            this.updateSectionData(sectionId, sectionData);
        }

        this.updateTimerDisplay(sectionId, 0);
        this.lockSectionInputs(sectionId);
        this.unlockNextSection(sectionId);
        
        showToast(`${this.getSectionName(sectionId)} completed!`, 'success');
        triggerConfetti();
        
        updateDashboard();
    }

    updateTimerDisplay(sectionId, remainingSeconds) {
        const hours = Math.floor(remainingSeconds / 3600);
        const minutes = Math.floor((remainingSeconds % 3600) / 60);
        const seconds = remainingSeconds % 60;
        
        const timeString = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        
        const timerDisplay = document.getElementById(`${sectionId}-timer-display`);
        if (timerDisplay) {
            timerDisplay.textContent = timeString;
        }
        
        const dashboardTimer = document.querySelector(`[data-timer="${sectionId}"]`);
        if (dashboardTimer) {
            dashboardTimer.textContent = timeString;
        }
    }

    setTimerWarning(sectionId, level) {
        const timerDisplay = document.getElementById(`${sectionId}-timer-display`);
        if (timerDisplay) {
            timerDisplay.classList.remove('warning', 'danger');
            timerDisplay.classList.add(level);
        }
    }

    getSectionData(sectionId) {
        const sections = Storage.get(CONFIG.STORAGE_KEYS.SECTIONS) || {};
        return sections[sectionId] || null;
    }

    updateSectionData(sectionId, data) {
        const sections = Storage.get(CONFIG.STORAGE_KEYS.SECTIONS) || {};
        sections[sectionId] = { ...sections[sectionId], ...data };
        Storage.set(CONFIG.STORAGE_KEYS.SECTIONS, sections);
    }

    lockSectionInputs(sectionId) {
        const section = document.getElementById(`section-${sectionId}`);
        if (section) {
            const inputs = section.querySelectorAll('input, textarea, button');
            inputs.forEach(input => {
                if (!input.classList.contains('btn-back')) {
                    input.disabled = true;
                }
            });
        }
    }

    unlockNextSection(currentSectionId) {
        const sectionOrder = ['decode', 'sculptors', 'codecrafter'];
        const currentIndex = sectionOrder.indexOf(currentSectionId);
        
        if (currentIndex < sectionOrder.length - 1) {
            const nextSectionId = sectionOrder[currentIndex + 1];
            const sections = Storage.get(CONFIG.STORAGE_KEYS.SECTIONS) || {};
            
            if (!sections[nextSectionId] || sections[nextSectionId].status === 'locked') {
                sections[nextSectionId] = {
                    status: 'available',
                    duration: CONFIG.SECTION_DURATION,
                    endTime: null,
                    startTime: null
                };
                Storage.set(CONFIG.STORAGE_KEYS.SECTIONS, sections);
            }
        }
        
        updateDashboard();
    }

    getSectionName(sectionId) {
        const names = {
            decode: 'Decode & Conquer',
            sculptors: 'Virtual Sculptors',
            codecrafter: "Codecrafter's Odyssey"
        };
        return names[sectionId] || sectionId;
    }
}

const timerManager = new TimerManager();

// ============================================
// AUTOSAVE MANAGER
// ============================================

class AutosaveManager {
    constructor() {
        this.pendingChanges = {};
        this.timeouts = {};
    }

    schedule(sectionId, data) {
        if (this.timeouts[sectionId]) {
            clearTimeout(this.timeouts[sectionId]);
        }

        this.pendingChanges[sectionId] = data;

        this.timeouts[sectionId] = setTimeout(() => {
            this.save(sectionId);
        }, CONFIG.AUTOSAVE_DELAY);
    }

    save(sectionId) {
        const data = this.pendingChanges[sectionId];
        if (!data) return;

        switch (sectionId) {
            case 'decode':
                Storage.set(CONFIG.STORAGE_KEYS.DECODE_ANSWERS, data);
                break;
            case 'sculptors':
                Storage.set(CONFIG.STORAGE_KEYS.SCULPTORS_DATA, data);
                break;
            case 'codecrafter':
                Storage.set(CONFIG.STORAGE_KEYS.CODECRAFTER_DATA, data);
                break;
        }

        this.showSaveIndicator(sectionId);
        delete this.pendingChanges[sectionId];
    }

    showSaveIndicator(sectionId) {
        const indicator = document.getElementById(`${sectionId}-save-indicator`);
        if (indicator) {
            indicator.classList.add('visible');
            setTimeout(() => {
                indicator.classList.remove('visible');
            }, 2000);
        }
    }
}

const autosaveManager = new AutosaveManager();

// ============================================
// UI HELPERS
// ============================================

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.style.animation = 'slideIn 0.3s ease-out reverse';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function triggerConfetti() {
    const container = document.getElementById('confetti-container');
    container.classList.remove('hidden');
    
    const colors = ['#4CFF9A', '#D9FFE7', '#6bcb77', '#ffd93d', '#ff6b6b'];
    
    for (let i = 0; i < 80; i++) {
        const confetti = document.createElement('div');
        confetti.className = 'confetti';
        confetti.style.left = Math.random() * 100 + '%';
        confetti.style.background = colors[Math.floor(Math.random() * colors.length)];
        confetti.style.animationDelay = Math.random() * 2 + 's';
        confetti.style.animationDuration = (Math.random() * 2 + 3) + 's';
        
        container.appendChild(confetti);
        
        setTimeout(() => confetti.remove(), 6000);
    }
    
    setTimeout(() => {
        container.classList.add('hidden');
    }, 6000);
}

function showSection(sectionId) {
    document.querySelectorAll('section').forEach(section => {
        section.classList.add('hidden');
    });
    
    const target = document.getElementById(sectionId);
    if (target) {
        target.classList.remove('hidden');
    }
    
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href') === `#${sectionId}`) {
            link.classList.add('active');
        }
    });
    
    window.scrollTo(0, 0);
}

function showHome() {
    showSection('home');
}

function showDashboard() {
    updateDashboard();
    showSection('dashboard');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// ============================================
// DASHBOARD
// ============================================

function updateDashboard() {
    const sections = Storage.get(CONFIG.STORAGE_KEYS.SECTIONS) || {};
    const participant = Storage.get(CONFIG.STORAGE_KEYS.PARTICIPANT);
    
    const participantDisplay = document.getElementById('participant-display');
    if (participant && participantDisplay) {
        const userName = escapeHtml(participant.name);
        const userTeam = participant.team ? ` (${escapeHtml(participant.team)})` : '';
        participantDisplay.innerHTML = `
            <span class="participant-name">Hello, ${userName}${userTeam}!</span>
        `;
    }
    
    const sectionConfigs = [
        { id: 'decode', name: 'Decode & Conquer', icon: '🔐', desc: 'Crack cipher codes and decode hidden messages to unlock the secrets within.' },
        { id: 'sculptors', name: 'Virtual Sculptors', icon: '🎨', desc: 'Create a 3D Solar System model in Tinkercad and showcase your digital artistry.' },
        { id: 'codecrafter', name: "Codecrafter's Odyssey", icon: '💻', desc: 'Find QR codes across campus, assemble the code, and run it to complete your quest.' }
    ];
    
    sectionConfigs.forEach((config, index) => {
        const card = document.querySelector(`.dashboard-card[data-section="${config.id}"]`);
        if (!card) return;
        
        const sectionData = sections[config.id] || { status: index === 0 ? 'available' : 'locked' };
        const statusPill = card.querySelector(`[data-status="${sectionData.status}"]`);
        const startBtn = card.querySelector(`[data-section="${config.id}"]`);
        const timerDisplay = card.querySelector(`[data-timer="${config.id}"]`);
        
        card.querySelectorAll('.status-pill').forEach(pill => pill.classList.add('hidden'));
        if (statusPill) {
            statusPill.classList.remove('hidden');
            statusPill.className = `status-pill status-${sectionData.status}`;
            statusPill.textContent = sectionData.status;
        }
        
        if (startBtn) {
            startBtn.disabled = sectionData.status !== 'available' && sectionData.status !== 'running';
            startBtn.innerHTML = `<span class="btn-text">${sectionData.status === 'running' ? 'Resume Mission' : sectionData.status === 'completed' ? 'Completed' : 'Start Mission'}</span>`;
        }
        
        if (timerDisplay && sectionData.status === 'running' && sectionData.endTime) {
            const remaining = Math.max(0, sectionData.endTime - Date.now());
            const remainingSeconds = Math.floor(remaining / 1000);
            const hours = Math.floor(remainingSeconds / 3600);
            const minutes = Math.floor((remainingSeconds % 3600) / 60);
            const seconds = remainingSeconds % 60;
            timerDisplay.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        } else {
            timerDisplay.textContent = '--:--:--';
        }
        
        card.classList.remove('completed', 'running');
        if (sectionData.status === 'completed') card.classList.add('completed');
        if (sectionData.status === 'running') card.classList.add('running');
    });
}

// ============================================
// DECODE & CONQUER SECTION
// ============================================

function renderDecodeChallenges() {
    const container = document.getElementById('decode-challenges');
    if (!container) return;
    
    const savedAnswers = Storage.get(CONFIG.STORAGE_KEYS.DECODE_ANSWERS) || {};
    const sectionData = timerManager.getSectionData('decode');
    const isLocked = sectionData && sectionData.status === 'completed';
    
    container.innerHTML = CIPHER_CHALLENGES.map(challenge => `
        <article class="challenge-card">
            <div class="challenge-header">
                <span class="challenge-number">Challenge ${challenge.id}</span>
                <span class="cipher-type">${escapeHtml(challenge.type)}</span>
            </div>
            <div class="cipher-text">${escapeHtml(challenge.cipherText)}</div>
            <button class="hint-toggle" onclick="toggleHint(${challenge.id})">💡 Show Hint</button>
            <div class="hint-content" id="hint-${challenge.id}">${escapeHtml(challenge.hint)}</div>
            <input type="text" 
                   class="challenge-input" 
                   id="answer-${challenge.id}" 
                   placeholder="Type your decoded answer..."
                   value="${escapeHtml(savedAnswers[challenge.id] || '')}"
                   ${isLocked ? 'disabled' : ''}
                   onchange="saveDecodeAnswer(${challenge.id}, this.value)"
                   oninput="checkDecodeAnswer(${challenge.id}, this.value)">
            <div class="check-answer" id="check-${challenge.id}"></div>
        </article>
    `).join('');
    
    updateDecodeProgress();
}

function toggleHint(challengeId) {
    const hint = document.getElementById(`hint-${challengeId}`);
    if (hint) {
        hint.classList.toggle('visible');
    }
}

function saveDecodeAnswer(challengeId, value) {
    const answers = Storage.get(CONFIG.STORAGE_KEYS.DECODE_ANSWERS) || {};
    answers[challengeId] = value;
    autosaveManager.schedule('decode', answers);
    updateDecodeProgress();
}

function checkDecodeAnswer(challengeId, value) {
    const challenge = CIPHER_CHALLENGES.find(c => c.id === challengeId);
    const checkElement = document.getElementById(`check-${challengeId}`);
    
    if (!challenge || !checkElement) return;
    
    const normalizedValue = value.toLowerCase().trim();
    const normalizedAnswer = challenge.answer.toLowerCase().trim();
    
    if (normalizedValue === normalizedAnswer) {
        checkElement.textContent = '✓ Correct!';
        checkElement.className = 'check-answer correct';
    } else if (normalizedValue.length > 0) {
        checkElement.textContent = '✗ Keep trying...';
        checkElement.className = 'check-answer incorrect';
    } else {
        checkElement.textContent = '';
    }
}

function updateDecodeProgress() {
    const answers = Storage.get(CONFIG.STORAGE_KEYS.DECODE_ANSWERS) || {};
    const answered = Object.keys(answers).filter(k => answers[k].trim()).length;
    
    const progressFill = document.querySelector('[data-progress="decode"]');
    const progressText = document.querySelector('[data-progress-text="decode"]');
    
    if (progressFill) {
        progressFill.style.width = `${(answered / CIPHER_CHALLENGES.length) * 100}%`;
    }
    
    if (progressText) {
        progressText.textContent = `${answered}/${CIPHER_CHALLENGES.length} challenges`;
    }
}

// ============================================
// VIRTUAL SCULPTORS SECTION
// ============================================

function initSculptorsSection() {
    const uploadArea = document.getElementById('sculptors-upload-area');
    const fileInput = document.getElementById('sculptors-file');
    
    if (!uploadArea || !fileInput) return;
    
    const savedData = Storage.get(CONFIG.STORAGE_KEYS.SCULPTORS_DATA) || {};
    
    if (savedData.title) {
        document.getElementById('sculptors-title').value = savedData.title;
    }
    if (savedData.notes) {
        document.getElementById('sculptors-notes').value = savedData.notes;
    }
    
    loadSculptorsFile();
    
    uploadArea.addEventListener('click', () => fileInput.click());
    
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });
    
    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });
    
    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleSculptorsFile(files[0]);
        }
    });
    
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleSculptorsFile(e.target.files[0]);
        }
    });
    
    ['sculptors-title', 'sculptors-notes'].forEach(id => {
        const element = document.getElementById(id);
        if (element) {
            element.addEventListener('input', () => {
                const data = {
                    title: document.getElementById('sculptors-title').value,
                    notes: document.getElementById('sculptors-notes').value
                };
                autosaveManager.schedule('sculptors', data);
            });
        }
    });
}

async function loadSculptorsFile() {
    try {
        const fileData = await dbHelper.getFile('sculptors', 'submission');
        if (fileData) {
            const preview = document.getElementById('sculptors-preview');
            const imagePreview = document.getElementById('sculptors-image-preview');
            const fileInfo = document.getElementById('sculptors-file-info');
            
            preview.classList.remove('hidden');
            
            if (fileData.fileType.startsWith('image/')) {
                imagePreview.src = fileData.file;
                imagePreview.classList.remove('hidden');
                fileInfo.classList.add('hidden');
            } else {
                imagePreview.classList.add('hidden');
                fileInfo.classList.remove('hidden');
                fileInfo.querySelector('.file-name').textContent = fileData.fileName;
                fileInfo.querySelector('.file-size').textContent = formatFileSize(fileData.fileSize);
            }
        }
    } catch (e) {
        console.error('Error loading sculptors file:', e);
    }
}

async function handleSculptorsFile(file) {
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg'];
    const validExtensions = ['.png', '.jpg', '.jpeg', '.stl', '.obj'];
    const fileExt = '.' + file.name.split('.').pop().toLowerCase();
    
    if (!validTypes.includes(file.type) && !validExtensions.includes(fileExt)) {
        showToast('Invalid file type. Please upload PNG, JPG, JPEG, STL, or OBJ files.', 'error');
        return;
    }
    
    try {
        await dbHelper.saveFile('sculptors', 'submission', file);
        
        const preview = document.getElementById('sculptors-preview');
        const imagePreview = document.getElementById('sculptors-image-preview');
        const fileInfo = document.getElementById('sculptors-file-info');
        
        preview.classList.remove('hidden');
        
        if (file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                imagePreview.src = e.target.result;
                imagePreview.classList.remove('hidden');
                fileInfo.classList.add('hidden');
            };
            reader.readAsDataURL(file);
        } else {
            imagePreview.classList.add('hidden');
            fileInfo.classList.remove('hidden');
            fileInfo.querySelector('.file-name').textContent = file.name;
            fileInfo.querySelector('.file-size').textContent = formatFileSize(file.size);
        }
        
        showToast('File uploaded successfully!', 'success');
    } catch (e) {
        console.error('Error saving file:', e);
        showToast('Error saving file. Try again.', 'error');
    }
}

// ============================================
// CODECRAFTER SECTION
// ============================================

function initCodecrafterSection() {
    const container = document.getElementById('code-parts-container');
    if (!container) return;
    
    const savedData = Storage.get(CONFIG.STORAGE_KEYS.CODECRAFTER_DATA) || {};
    
    container.innerHTML = CODE_PARTS.map((part, index) => `
        <div class="code-part-input">
            <label>Part ${index + 1}</label>
            <textarea 
                id="code-part-${index}" 
                placeholder="Paste code part ${index + 1} here..."
                onchange="saveCodecrafterData()"
            >${escapeHtml(savedData.codeParts ? savedData.codeParts[index] || '' : '')}</textarea>
        </div>
    `).join('');
    
    loadCodecrafterScreenshot();
    
    document.getElementById('combine-code-btn')?.addEventListener('click', combineCode);
    document.getElementById('copy-code-btn')?.addEventListener('click', copyCombinedCode);
    
    initCodecrafterUpload();
}

function saveCodecrafterData() {
    const codeParts = [];
    for (let i = 0; i < CODE_PARTS.length; i++) {
        const input = document.getElementById(`code-part-${i}`);
        codeParts.push(input ? input.value : '');
    }
    
    const data = { codeParts };
    autosaveManager.schedule('codecrafter', data);
}

function combineCode() {
    const codeParts = [];
    for (let i = 0; i < CODE_PARTS.length; i++) {
        const input = document.getElementById(`code-part-${i}`);
        if (input && input.value.trim()) {
            codeParts.push(input.value.trim());
        }
    }
    
    const combined = codeParts.join('\n');
    const display = document.getElementById('combined-code-display');
    if (display) {
        display.innerHTML = `<code>${escapeHtml(combined || '# No code parts entered yet...')}</code>`;
    }
    
    if (codeParts.length > 0) {
        showToast('Code combined successfully!', 'success');
    }
}

function copyCombinedCode() {
    const codeParts = [];
    for (let i = 0; i < CODE_PARTS.length; i++) {
        const input = document.getElementById(`code-part-${i}`);
        if (input && input.value.trim()) {
            codeParts.push(input.value.trim());
        }
    }
    
    const combined = codeParts.join('\n');
    
    navigator.clipboard.writeText(combined).then(() => {
        showToast('Code copied to clipboard!', 'success');
    }).catch(() => {
        showToast('Failed to copy code', 'error');
    });
}

function initCodecrafterUpload() {
    const uploadArea = document.getElementById('codecrafter-upload-area');
    const fileInput = document.getElementById('codecrafter-file');
    
    if (!uploadArea || !fileInput) return;
    
    uploadArea.addEventListener('click', () => fileInput.click());
    
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('dragover');
    });
    
    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('dragover');
    });
    
    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleCodecrafterFile(files[0]);
        }
    });
    
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleCodecrafterFile(e.target.files[0]);
        }
    });
}

async function loadCodecrafterScreenshot() {
    try {
        const fileData = await dbHelper.getFile('codecrafter', 'screenshot');
        if (fileData) {
            const preview = document.getElementById('codecrafter-preview');
            const imagePreview = document.getElementById('codecrafter-image-preview');
            
            preview.classList.remove('hidden');
            imagePreview.src = fileData.file;
        }
    } catch (e) {
        console.error('Error loading screenshot:', e);
    }
}

async function handleCodecrafterFile(file) {
    if (!file.type.startsWith('image/')) {
        showToast('Please upload an image file (PNG, JPG, JPEG)', 'error');
        return;
    }
    
    try {
        await dbHelper.saveFile('codecrafter', 'screenshot', file);
        
        const preview = document.getElementById('codecrafter-preview');
        const imagePreview = document.getElementById('codecrafter-image-preview');
        
        preview.classList.remove('hidden');
        
        const reader = new FileReader();
        reader.onload = (e) => {
            imagePreview.src = e.target.result;
        };
        reader.readAsDataURL(file);
        
        showToast('Screenshot uploaded successfully!', 'success');
    } catch (e) {
        console.error('Error saving screenshot:', e);
        showToast('Error saving screenshot. Try again.', 'error');
    }
}

// ============================================
// SECTION NAVIGATION
// ============================================

function startSection(sectionId) {
    const sections = Storage.get(CONFIG.STORAGE_KEYS.SECTIONS) || {};
    const sectionData = sections[sectionId];
    
    if (!sectionData || (sectionData.status !== 'available' && sectionData.status !== 'running')) {
        showToast('This section is not available yet', 'warning');
        return;
    }
    
    for (const [id, data] of Object.entries(sections)) {
        if (data.status === 'running' && id !== sectionId) {
            showToast('Please complete the current section first', 'warning');
            return;
        }
    }
    
    if (sectionData.status === 'available' || !sectionData.endTime) {
        timerManager.startTimer(sectionId, CONFIG.SECTION_DURATION);
    } else {
        timerManager.resumeTimer(sectionId);
    }
    
    showSection(`section-${sectionId}`);
    
    if (sectionId === 'decode') {
        renderDecodeChallenges();
    } else if (sectionId === 'sculptors') {
        initSculptorsSection();
    } else if (sectionId === 'codecrafter') {
        initCodecrafterSection();
    }
    
    updateDashboard();
}

function finishSectionEarly(sectionId) {
    if (!confirm(`Are you sure you want to finish ${timerManager.getSectionName(sectionId)} early? You cannot return to this section.`)) {
        return;
    }
    
    timerManager.completeSection(sectionId);
    showDashboard();
}

// ============================================
// EVENT LISTENERS & INITIALIZATION
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    dbHelper.open().catch(console.error);
    
    const participant = Storage.get(CONFIG.STORAGE_KEYS.PARTICIPANT);
    if (!participant) {
        document.getElementById('participant-modal').classList.add('active');
    } else {
        // Update robot speech bubble with user's name
        const speechText = document.getElementById('robot-speech-text');
        if (speechText) {
            speechText.textContent = `Hi ${participant.name.split(' ')[0]}!`;
        }
    }
    
    const sections = Storage.get(CONFIG.STORAGE_KEYS.SECTIONS) || {};
    if (!sections.decode) {
        sections.decode = { status: 'available', duration: CONFIG.SECTION_DURATION };
        Storage.set(CONFIG.STORAGE_KEYS.SECTIONS, sections);
    }
    
    for (const [sectionId, sectionData] of Object.entries(sections)) {
        if (sectionData.status === 'running' && sectionData.endTime) {
            const remaining = sectionData.endTime - Date.now();
            if (remaining > 0) {
                timerManager.resumeTimer(sectionId);
            } else {
                timerManager.completeSection(sectionId);
            }
        }
    }
    
    const navToggle = document.querySelector('.nav-toggle');
    const navMenu = document.querySelector('.nav-menu');
    
    navToggle?.addEventListener('click', () => {
        navMenu.classList.toggle('active');
        navToggle.setAttribute('aria-expanded', navMenu.classList.contains('active'));
    });
    
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', () => {
            navMenu.classList.remove('active');
            navToggle.setAttribute('aria-expanded', 'false');
        });
    });
    
    document.getElementById('enter-dashboard-btn')?.addEventListener('click', () => {
        const participant = Storage.get(CONFIG.STORAGE_KEYS.PARTICIPANT);
        if (participant) {
            showDashboard();
        } else {
            document.getElementById('participant-modal').classList.add('active');
        }
    });
    
    document.getElementById('participant-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const formData = new FormData(e.target);
        const participant = {
            name: formData.get('name'),
            class: formData.get('class'),
            email: formData.get('email'),
            team: formData.get('team'),
            registeredAt: Date.now()
        };
        
        Storage.set(CONFIG.STORAGE_KEYS.PARTICIPANT, participant);
        document.getElementById('participant-modal').classList.remove('active');
        
        // Update robot speech bubble with user's name
        const speechText = document.getElementById('robot-speech-text');
        if (speechText) {
            const firstName = participant.name.split(' ')[0];
            speechText.textContent = `Hi ${firstName}!`;
        }
        
        showToast('Welcome to Techmaze!', 'success');
        showDashboard();
    });
    
    document.querySelectorAll('.dashboard-card').forEach(card => {
        card.addEventListener('click', (e) => {
            if (!e.target.closest('button')) {
                const sectionId = card.dataset.section;
                const sections = Storage.get(CONFIG.STORAGE_KEYS.SECTIONS) || {};
                const sectionData = sections[sectionId];
                
                if (sectionData && (sectionData.status === 'available' || sectionData.status === 'running')) {
                    startSection(sectionId);
                }
            }
        });
    });
    
    document.querySelectorAll('.btn-start').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            startSection(btn.dataset.section);
        });
    });
    
    document.querySelectorAll('.btn-finish').forEach(btn => {
        btn.addEventListener('click', () => {
            finishSectionEarly(btn.dataset.section);
        });
    });
    
    document.querySelectorAll('.ai-policy-trigger').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            document.getElementById('ai-rules-modal').classList.add('active');
        });
    });
    
    document.getElementById('ai-rules-close-btn')?.addEventListener('click', () => {
        document.getElementById('ai-rules-modal').classList.remove('active');
    });
    
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            const href = this.getAttribute('href');
            if (href !== '#') {
                e.preventDefault();
                const target = document.querySelector(href);
                if (target) {
                    target.scrollIntoView({ behavior: 'smooth' });
                }
            }
        });
    });
    
    setInterval(updateDashboard, 1000);
    
    updateDashboard();
});

document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
        const sections = Storage.get(CONFIG.STORAGE_KEYS.SECTIONS) || {};
        for (const [sectionId, sectionData] of Object.entries(sections)) {
            if (sectionData.status === 'running') {
                timerManager.resumeTimer(sectionId);
            }
        }
    }
});
