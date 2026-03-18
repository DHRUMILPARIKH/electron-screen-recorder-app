const videoPreview = document.getElementById('videoPreview');
const btnSource = document.getElementById('btnSource');
const btnStart = document.getElementById('btnStart');
const btnStop = document.getElementById('btnStop');
const btnFolder = document.getElementById('btnFolder');
const status = document.getElementById('status');
const modal = document.getElementById('modal');
const sourceList = document.getElementById('sourceList');

let mediaRecorder;
let recordedChunks = [];
let currentStream = null;
let timerInterval;
let seconds = 0;

// Show recordings path on load
(async () => {
  const recPath = await window.electronAPI.getRecordingsPath();
  status.textContent = `Recordings save to: ${recPath}`;
})();

// Choose source
btnSource.addEventListener('click', async () => {
  const sources = await window.electronAPI.getSources();
  sourceList.innerHTML = '';

  sources.forEach(source => {
    const div = document.createElement('div');
    div.className = 'source-item';
    div.innerHTML = `
      <img src="${source.thumbnail}" alt="${source.name}">
      <span>${source.name}</span>
    `;
    div.addEventListener('click', () => selectSource(source));
    sourceList.appendChild(div);
  });

  modal.classList.add('active');
});

// Close modal on overlay click
modal.addEventListener('click', (e) => {
  if (e.target === modal) modal.classList.remove('active');
});

async function selectSource(source) {
  modal.classList.remove('active');

  // Stop previous stream
  if (currentStream) {
    currentStream.getTracks().forEach(t => t.stop());
  }

  try {
    // Tell main process which source we picked
    await window.electronAPI.selectSource(source.id);

    // Use getDisplayMedia — main process handles source selection via setDisplayMediaRequestHandler
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      audio: true,
    });

    currentStream = stream;
    videoPreview.srcObject = stream;
    btnStart.disabled = false;
    status.textContent = `Source: ${source.name}`;
    status.className = '';

    // Handle stream ending (e.g. if source window closes)
    stream.getVideoTracks()[0].addEventListener('ended', () => {
      videoPreview.srcObject = null;
      currentStream = null;
      btnStart.disabled = true;
      status.textContent = 'Stream ended — select a new source';
    });
  } catch (err) {
    console.error('Failed to get stream:', err);
    status.textContent = `Error: ${err.message}`;
  }
}

// Start recording
btnStart.addEventListener('click', () => {
  recordedChunks = [];
  const stream = videoPreview.srcObject;

  mediaRecorder = new MediaRecorder(stream, {
    mimeType: 'video/webm; codecs=vp9',
  });

  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) recordedChunks.push(e.data);
  };

  mediaRecorder.onstop = saveRecording;
  mediaRecorder.start();

  btnStart.disabled = true;
  btnStop.disabled = false;
  btnSource.disabled = true;

  seconds = 0;
  updateTimer();
  timerInterval = setInterval(() => {
    seconds++;
    updateTimer();
  }, 1000);

  status.className = 'recording';
});

// Stop recording
btnStop.addEventListener('click', () => {
  mediaRecorder.stop();
  clearInterval(timerInterval);
  btnStop.disabled = true;
  btnStart.disabled = false;
  btnSource.disabled = false;
  status.textContent = 'Saving...';
  status.className = '';
});

async function saveRecording() {
  const blob = new Blob(recordedChunks, { type: 'video/webm' });
  const buffer = await blob.arrayBuffer();
  const filePath = await window.electronAPI.saveVideo(buffer);

  if (filePath) {
    status.textContent = `Saved: ${filePath}`;
  } else {
    status.textContent = 'Save failed';
  }
}

// Open recordings folder
btnFolder.addEventListener('click', () => {
  window.electronAPI.openRecordingsFolder();
});

function updateTimer() {
  const mins = String(Math.floor(seconds / 60)).padStart(2, '0');
  const secs = String(seconds % 60).padStart(2, '0');
  status.textContent = `Recording ${mins}:${secs}`;
}
