const { app, BrowserWindow, ipcMain, desktopCapturer, dialog, shell, session } = require('electron');
const path = require('path');
const fs = require('fs');

const RECORDINGS_DIR = path.join(app.getPath('videos'), 'ScreenRecorder');

let mainWindow;
let selectedSourceId = null;

function createWindow() {
  if (!fs.existsSync(RECORDINGS_DIR)) {
    fs.mkdirSync(RECORDINGS_DIR, { recursive: true });
  }

  mainWindow = new BrowserWindow({
    width: 900,
    height: 650,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  // Modern Electron: handle getDisplayMedia requests from renderer
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    if (selectedSourceId) {
      desktopCapturer.getSources({ types: ['window', 'screen'] }).then(sources => {
        const source = sources.find(s => s.id === selectedSourceId);
        if (source) {
          callback({ video: source, audio: 'loopback' });
        } else {
          callback({ video: sources[0], audio: 'loopback' });
        }
      });
    } else {
      desktopCapturer.getSources({ types: ['screen'] }).then(sources => {
        callback({ video: sources[0], audio: 'loopback' });
      });
    }
  });

  mainWindow.loadFile('index.html');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});

// Get available screen sources (for custom picker UI)
ipcMain.handle('get-sources', async () => {
  const sources = await desktopCapturer.getSources({
    types: ['window', 'screen'],
    thumbnailSize: { width: 150, height: 150 },
  });
  return sources.map(s => ({
    id: s.id,
    name: s.name,
    thumbnail: s.thumbnail.toDataURL(),
  }));
});

// Renderer tells main which source was picked
ipcMain.handle('select-source', (event, sourceId) => {
  selectedSourceId = sourceId;
  return true;
});

// Auto-save recorded video
ipcMain.handle('save-video', async (event, buffer) => {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filePath = path.join(RECORDINGS_DIR, `recording-${timestamp}.webm`);
  fs.writeFileSync(filePath, Buffer.from(buffer));
  return filePath;
});

// Open recordings folder
ipcMain.handle('open-recordings-folder', () => {
  shell.openPath(RECORDINGS_DIR);
  return RECORDINGS_DIR;
});

// Get recordings folder path
ipcMain.handle('get-recordings-path', () => {
  return RECORDINGS_DIR;
});
