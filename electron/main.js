/**
 * Compta Pro — Electron Main Process
 * Wraps the Vite-built React app in a native window.
 * Data is stored in localStorage inside the renderer (same as the web build).
 */

const { app, BrowserWindow, Menu, shell, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');

// ── Constants ─────────────────────────────────────────────────────────────────

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
const WINDOW_STATE_FILE = path.join(app.getPath('userData'), 'window-state.json');

// ── Window state persistence ──────────────────────────────────────────────────

function loadWindowState() {
  try {
    const raw = fs.readFileSync(WINDOW_STATE_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return { width: 1280, height: 800, x: undefined, y: undefined, maximized: false };
  }
}

function saveWindowState(win) {
  try {
    const bounds = win.getBounds();
    const state = { ...bounds, maximized: win.isMaximized() };
    fs.writeFileSync(WINDOW_STATE_FILE, JSON.stringify(state));
  } catch { /* ignore */ }
}

// ── Create main window ────────────────────────────────────────────────────────

let mainWindow = null;

function createWindow() {
  const state = loadWindowState();

  mainWindow = new BrowserWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 900,
    minHeight: 600,
    title: 'Compta Pro',
    backgroundColor: '#ffffff',
    show: false, // show after ready-to-show for smooth launch
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Restore maximized state
  if (state.maximized) mainWindow.maximize();

  // Load app

  console.log("app.isPackaged =", app.isPackaged);
  console.log("NODE_ENV =", process.env.NODE_ENV);
  console.log("isDev =", isDev);
  if (isDev) {
      // En développement
  mainWindow.loadURL("http://localhost:5173");

  mainWindow.webContents.openDevTools({ mode: "detach" });

} else {

  // En production
  const indexPath = path.join(__dirname, "../dist/index.html");

  console.log("DIR =", __dirname);
  console.log("INDEX =", indexPath);
  console.log("EXISTS =", fs.existsSync(indexPath));

  mainWindow.loadFile(indexPath);

  // Toujours ouvrir les DevTools
  mainWindow.webContents.openDevTools({ mode: "detach" });

  // Toutes les erreurs JS du renderer
  mainWindow.webContents.on(
    "console-message",
    (_event, level, message, line, source) => {
      console.log(
        `[Renderer ${level}] ${message} (${source}:${line})`
      );
    }
  );

  // Si la page plante
  mainWindow.webContents.on(
    "render-process-gone",
    (_event, details) => {
      console.error("Renderer crashed:", details);
    }
  );

  // Si le chargement échoue
  mainWindow.webContents.on(
    "did-fail-load",
    (_event, code, desc, url) => {
      console.error("Failed load:", code, desc, url);
    }
  );

  // Quand la page est chargée
  mainWindow.webContents.on("did-finish-load", () => {
    console.log("Page loaded");
  });
}

  // Show window once content is ready (avoids white flash)
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    mainWindow.focus();
  });

  // Persist window state on close
  mainWindow.on('close', () => saveWindowState(mainWindow));

  mainWindow.on('closed', () => { mainWindow = null; });

  // Open external links in default browser, not in Electron
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) shell.openExternal(url);
    return { action: 'deny' };
  });
}

// ── App lifecycle ─────────────────────────────────────────────────────────────

app.whenReady().then(() => {
  buildMenu();
  createWindow();

  app.on('activate', () => {
    // macOS: re-create window when clicking dock icon
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// ── IPC handlers ─────────────────────────────────────────────────────────────

// Export dialog: let renderer trigger a Save As dialog
ipcMain.handle('show-save-dialog', async (_event, options) => {
  const result = await dialog.showSaveDialog(mainWindow, options);
  return result;
});

// Write file after Save As dialog
ipcMain.handle('write-file', async (_event, { filePath, data }) => {
  try {
    const buffer = Buffer.from(data);
    fs.writeFileSync(filePath, buffer);
    return { success: true };
  } catch (err) {
    return { success: false, error: err.message };
  }
});

// App version
ipcMain.handle('get-app-version', () => app.getVersion());

// ── Application menu ──────────────────────────────────────────────────────────

function buildMenu() {
  const isMac = process.platform === 'darwin';

  const template = [
    ...(isMac ? [{ label: app.name, submenu: [
      { role: 'about' }, { type: 'separator' },
      { role: 'services' }, { type: 'separator' },
      { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' },
      { type: 'separator' }, { role: 'quit' },
    ]}] : []),
    {
      label: 'File',
      submenu: [
        isMac ? { role: 'close' } : { role: 'quit', label: 'Quitter' },
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo', label: 'Annuler' },
        { role: 'redo', label: 'Rétablir' },
        { type: 'separator' },
        { role: 'cut', label: 'Couper' },
        { role: 'copy', label: 'Copier' },
        { role: 'paste', label: 'Coller' },
        { role: 'selectAll', label: 'Tout sélectionner' },
      ],
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload', label: 'Actualiser' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Zoom normal' },
        { role: 'zoomIn', label: 'Zoom +' },
        { role: 'zoomOut', label: 'Zoom -' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Plein écran' },
        ...(isDev ? [{ type: 'separator' }, { role: 'toggleDevTools', label: 'Outils développeur' }] : []),
      ],
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About Compta Pro',
          click: () => dialog.showMessageBox(mainWindow, {
            type: 'info',
            title: 'Compta Pro',
            message: 'Compta Pro',
            detail: `Version ${app.getVersion()}\nApplication de comptabilité multi-organismes\n\n© 2025`,
          }),
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
