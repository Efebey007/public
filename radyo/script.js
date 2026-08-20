// Audio Context and Visualizer Setup
let audioContext;
let analyser;
let audioSource;
let audio = new Audio();
let audioContextCreated = false;
let animationId;
let timeOffset = 0;
let reconnectTimer;
let reconnectAttempts = 0;
let userPaused = false;

const timeApiUrl = 'https://gateway.timeapi.world/timezone/Europe/Istanbul';

// DOM Elements
const playPauseBtn = document.getElementById('playPauseBtn');
const streamTitle = document.getElementById('streamTitle');
const streamDescription = document.getElementById('streamDescription');
const streamStatus = document.getElementById('streamStatus');
const viewersEl = document.getElementById('viewers');
const bitrateEl = document.getElementById('bitrate');
const volumeSlider = document.getElementById('volumeSlider');

// Radio Player Configuration
const radioPlayer = {
    url: 'https://stream-proxy.efeb-ey1903-dashcloudflare.workers.dev/',
    title: 'Radyo Oynatıcı',
    artist: 'Canlı yayın',
    isPlaying: false
};

// Initialize the player
function initPlayer() {
    // Set up audio element
    audio.src = radioPlayer.url;
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';

    // Set up volume control
    volumeSlider.addEventListener('input', () => {
        audio.volume = volumeSlider.value / 100;
    });
    audio.volume = volumeSlider.value / 100;

    // Set up event listeners
    playPauseBtn.addEventListener('click', togglePlayPause);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onRadioEnded);
    audio.addEventListener('error', onError);
    audio.addEventListener('stalled', scheduleReconnect);

    // Update radio player info
    updateRadioInfo();
    updatePlayerStatus('ready');
}

// Toggle play/pause
function togglePlayPause() {
    if (audio.paused) {
        userPaused = false;
        audio.play().catch(error => {
            console.error('Playback failed:', error);
            scheduleReconnect();
        });
    } else {
        userPaused = true;
        clearTimeout(reconnectTimer);
        audio.pause();
    }
}

// Playback functions
function onPlay() {
    reconnectAttempts = 0;
    playPauseBtn.innerHTML = '<i class="fas fa-pause"></i>';
    updatePlayerStatus('playing');
    startVisualizer();
}

function onPause() {
    playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
    if (userPaused) updatePlayerStatus('paused');
    stopVisualizer();
}

function onTrackEnded() {
    playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
    updatePlayerStatus('ended');
    stopVisualizer();
}

function onError() {
    playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
    stopVisualizer();
    scheduleReconnect();
}

// Progress and time updates

// Radio player information updates
function updateRadioInfo() {
    document.getElementById('trackTitle').textContent = radioPlayer.title;
    document.getElementById('trackArtist').textContent = radioPlayer.artist;
}

// Player status updates
function updatePlayerStatus(status) {
    const statusEl = document.getElementById('streamStatus');
    if (!statusEl) return;
    statusEl.textContent = status;
    statusEl.className = 'status-indicator ' + status;

    if (status === 'playing') {
        statusEl.textContent = 'Çalıyor';
        statusEl.classList.add('connected');
        statusEl.classList.remove('ready', 'paused', 'ended', 'error');
    } else if (status === 'paused') {
        statusEl.textContent = 'Duraklatıldı';
        statusEl.classList.add('paused');
        statusEl.classList.remove('ready', 'connected', 'ended', 'error');
    } else if (status === 'ready') {
        statusEl.textContent = 'Hazır';
        statusEl.classList.add('ready');
        statusEl.classList.remove('playing', 'paused', 'ended', 'error');
    } else if (status === 'ended') {
        statusEl.textContent = 'Yayın sona erdi';
        statusEl.classList.add('ended');
        statusEl.classList.remove('ready', 'playing', 'paused', 'error');
    } else if (status === 'error') {
        statusEl.textContent = 'Yeniden bağlanıyor';
        statusEl.classList.add('error');
        statusEl.classList.remove('ready', 'playing', 'paused', 'ended');
    }
}

// Radio player ended handler
function onRadioEnded() {
    playPauseBtn.innerHTML = '<i class="fas fa-play"></i>';
    stopVisualizer();
    scheduleReconnect();
}

function scheduleReconnect() {
    if (userPaused || reconnectTimer) return;

    reconnectAttempts += 1;
    updatePlayerStatus('error');
    const delay = Math.min(15000, 2000 * reconnectAttempts);
    reconnectTimer = setTimeout(() => {
        reconnectTimer = null;
        audio.src = radioPlayer.url;
        audio.load();
        audio.play().catch(() => scheduleReconnect());
    }, delay);
}

// Audio Visualizer
function createVisualizer() {
    if (!audioContextCreated) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 256;
        audioContextCreated = true;
    }

    if (audioSource) {
        audioSource.disconnect();
    }

    audioSource = audioContext.createMediaElementSource(audio);
    audioSource.connect(analyser);
    analyser.connect(audioContext.destination);
}

function drawVisualizer() {
    if (!analyser) return;

    const canvas = audioVisualizer;
    const ctx = canvas.getContext('2d');
    const WIDTH = canvas.width;
    const HEIGHT = canvas.height;

    analyser.fftSize = 256;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    // Draw gradient background
    const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    gradient.addColorStop(0, 'rgba(255, 107, 53, 0.3)');
    gradient.addColorStop(1, 'rgba(66, 153, 225, 0.3)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    analyser.getByteFrequencyData(dataArray);

    const barWidth = (WIDTH / bufferLength) * 2.5;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
        const barHeight = dataArray[i] / 2;

        // Draw bars
        const hue = i / bufferLength * 360;
        ctx.fillStyle = `hsl(${hue}, 100%, 50%)`;
        ctx.fillRect(x, HEIGHT - barHeight, barWidth, barHeight);

        x += barWidth + 1;
    }

    animationId = requestAnimationFrame(drawVisualizer);
}

function startVisualizer() {
    if (!document.getElementById('audioVisualizer')) return;
    createVisualizer();
    drawVisualizer();
}

function stopVisualizer() {
    if (animationId) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }
    if (audioSource) {
        audioSource.disconnect();
        audioSource = null;
    }
}

// Initialize the player when the page loads
window.addEventListener('DOMContentLoaded', () => {
    initPlayer();
    updateIstanbulTime();
    fetchIstanbulTime();
    setInterval(updateIstanbulTime, 1000);
    setInterval(fetchIstanbulTime, 60000);
});

function updateIstanbulTime() {
    const clock = document.getElementById('istanbulTime');
    const date = document.getElementById('istanbulDate');
    if (!clock || !date) return;

    const now = new Date(Date.now() + timeOffset);
    clock.textContent = new Intl.DateTimeFormat('tr-TR', {
        timeZone: 'Europe/Istanbul',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    }).format(now);
    date.textContent = new Intl.DateTimeFormat('tr-TR', {
        timeZone: 'Europe/Istanbul',
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    }).format(now);
}

async function fetchIstanbulTime() {
    try {
        const response = await fetch(timeApiUrl, { cache: 'no-store' });
        if (!response.ok) throw new Error(`Time API returned ${response.status}`);

        const payload = await response.json();
        const apiValue = payload.datetime || payload.dateTime || payload.currentDateTime ||
            payload.currentTime || payload.formatted;
        const apiDate = new Date(apiValue);
        if (!apiValue || Number.isNaN(apiDate.getTime())) {
            throw new Error('Time API returned no usable timestamp');
        }

        timeOffset = apiDate.getTime() - Date.now();
        updateIstanbulTime();
    } catch (error) {
        timeOffset = 0;
        console.warn('Using local Istanbul timezone fallback:', error.message);
        updateIstanbulTime();
    }
}