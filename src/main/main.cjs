
const { app, BrowserWindow, screen, ipcMain, globalShortcut } = require('electron');
const path = require('path');

let controlWindow;
let prompterWindow;
let store;
let isQuitting = false;
let saveBoundsTimer;

const isDev = process.env.NODE_ENV === 'development';

// Lazy load store
(async () => {
    const { default: Store } = await import('electron-store');
    store = new Store();
})();

const safeSet = (key, val) => {
    if (store) store.set(key, val);
};

const defaultSettings = {
    speed: 100,
    alwaysOnTop: true,
    clickThrough: false,
    scrollSpeedMode: 'PixelsPerSecond',
    wpm: 120,
    pixelsPerSecond: 60,
    startFrom: 'Top',
    loopEnabled: false,
    bookmarks: [],
    currentBookmarkIndex: 0,
    cursorIndex: 0,
    hotkeyPlayPause: 'F9',
    fontFamily: 'Segoe UI',
    fontSize: 36,
    lineHeight: 1.4,
    textColor: '#ffffff',
    backgroundColor: 'linear-gradient(180deg, rgba(15, 23, 42, 0.90) 0%, rgba(2, 6, 23, 0.98) 100%)',
    backgroundOpacity: 0.0,
    focusBandEnabled: false,
    focusBandIntensity: 0.2,
    textAlignment: 'center',
    dockMode: 'UnderCamera',
    cameraPosition: 'center',
    cameraXOffset: 0,
    cameraTopMargin: 0,
    monitorId: null,
    prompterBounds: { width: 800, height: 150, x: null, y: null },
    controlBounds: { width: 1000, height: 700, x: null, y: null }
};

const getSettings = () => {
    if (!store) return defaultSettings;
    const saved = store.get('settings', {});
    return { ...defaultSettings, ...saved, prompterBounds: { ...defaultSettings.prompterBounds, ...(saved.prompterBounds || {}) }, controlBounds: { ...defaultSettings.controlBounds, ...(saved.controlBounds || {}) } };
};

const saveSettings = (partial) => {
    if (!store) return;
    const current = getSettings();
    const next = { ...current, ...partial };
    store.set('settings', next);
};

const getDisplayForSettings = (settings) => {
    const displays = screen.getAllDisplays();
    if (settings.monitorId !== null) {
        const found = displays.find(d => d.id === settings.monitorId);
        if (found) return found;
    }
    return screen.getPrimaryDisplay();
};

const computePrompterBounds = (settings) => {
    const display = getDisplayForSettings(settings);
    const { bounds, workAreaSize } = display;
    const width = settings.prompterBounds.width || 800;
    const height = settings.prompterBounds.height || 150;

    if (settings.dockMode === 'UnderCamera') {
        let x = bounds.x;
        if (settings.cameraPosition === 'left') {
            x = bounds.x + 40;
        } else if (settings.cameraPosition === 'right') {
            x = bounds.x + workAreaSize.width - width - 40;
        } else {
            x = bounds.x + (workAreaSize.width - width) / 2;
        }
        x += settings.cameraXOffset;
        const y = bounds.y + settings.cameraTopMargin;
        return { x: Math.round(x), y: Math.round(y), width, height };
    }

    if (settings.prompterBounds.x !== null && settings.prompterBounds.y !== null) {
        return {
            x: settings.prompterBounds.x,
            y: settings.prompterBounds.y,
            width,
            height
        };
    }

    return {
        x: bounds.x + Math.round((workAreaSize.width - width) / 2),
        y: bounds.y + 20,
        width,
        height
    };
};

const applyPrompterSettings = (settings) => {
    if (!prompterWindow) return;
    const bounds = computePrompterBounds(settings);
    prompterWindow.setBounds(bounds);
    prompterWindow.setAlwaysOnTop(!!settings.alwaysOnTop);
    prompterWindow.setIgnoreMouseEvents(!!settings.clickThrough, { forward: true });
};

function createControlWindow() {
    const settings = getSettings();
    const bounds = settings.controlBounds || {};
    controlWindow = new BrowserWindow({
        width: bounds.width || 1000,
        height: bounds.height || 700,
        x: bounds.x ?? undefined,
        y: bounds.y ?? undefined,
        title: "HidePrompter Control",
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            nodeIntegration: false,
            contextIsolation: true,
        },
    });

    const startUrl = isDev
        ? 'http://localhost:5173'
        : `file://${path.join(__dirname, '../../dist/index.html')}`;

    controlWindow.maximize();
    controlWindow.loadURL(startUrl);

    controlWindow.on('closed', () => {
        controlWindow = null;
        if (prompterWindow) prompterWindow.close();
    });

    controlWindow.on('close', () => {
        if (isQuitting) return;
        const b = controlWindow.getBounds();
        saveSettings({ controlBounds: b });
    });
}

function createPrompterWindow() {
    if (prompterWindow) return;

    const settings = getSettings();
    const bounds = computePrompterBounds(settings);

    prompterWindow = new BrowserWindow({
        width: bounds.width,
        height: bounds.height,
        x: bounds.x,
        y: bounds.y,
        frame: false,
        transparent: true,
        alwaysOnTop: !!settings.alwaysOnTop,
        hasShadow: false,
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
            nodeIntegration: false,
            contextIsolation: true,
        },
    });

    const startUrl = isDev
        ? 'http://localhost:5173/#/prompter'
        : `file://${path.join(__dirname, '../../dist/index.html')}#/prompter`;

    prompterWindow.loadURL(startUrl);

    prompterWindow.on('closed', () => {
        prompterWindow = null;
    });

    prompterWindow.on('close', () => {
        if (isQuitting) return;
        const b = prompterWindow.getBounds();
        saveSettings({ prompterBounds: b });
    });

    prompterWindow.on('move', () => {
        if (getSettings().dockMode === 'UnderCamera') return;
        if (saveBoundsTimer) clearTimeout(saveBoundsTimer);
        saveBoundsTimer = setTimeout(() => {
            if (prompterWindow) saveSettings({ prompterBounds: prompterWindow.getBounds() });
        }, 300);
    });

    prompterWindow.on('resize', () => {
        if (saveBoundsTimer) clearTimeout(saveBoundsTimer);
        saveBoundsTimer = setTimeout(() => {
            if (prompterWindow) saveSettings({ prompterBounds: prompterWindow.getBounds() });
        }, 300);
    });
}

// Hydrate windows on load
const hydrateWindow = (win) => {
    if (!store) return;
    const settings = getSettings();

    win.webContents.send('update-settings', settings);

    if (win === prompterWindow) {
        applyPrompterSettings(settings);
    }
};

app.whenReady().then(() => {
    createControlWindow();
    createPrompterWindow();

    // IPC Communications
    ipcMain.handle('get-displays', () => {
        return screen.getAllDisplays().map(d => ({
            id: d.id,
            bounds: d.bounds,
            workAreaSize: d.workAreaSize,
            scaleFactor: d.scaleFactor
        }));
    });

    ipcMain.handle('get-settings', () => getSettings());

    ipcMain.on('update-script', (event, text) => {
        if (prompterWindow) {
            prompterWindow.webContents.send('update-script', text);
        }
    });

    ipcMain.on('update-settings', (event, settings) => {
        saveSettings(settings);
        if (prompterWindow) {
            prompterWindow.webContents.send('update-settings', settings);
        }
        if (settings.hotkeyPlayPause !== undefined) {
            registerHotkeys(getSettings());
        }
        if (settings.alwaysOnTop !== undefined || settings.clickThrough !== undefined || settings.dockMode || settings.monitorId !== undefined || settings.cameraPosition || settings.cameraXOffset !== undefined || settings.cameraTopMargin !== undefined || settings.prompterBounds) {
            applyPrompterSettings(getSettings());
        }
    });

    ipcMain.on('control-playback', (event, state) => {
        if (prompterWindow) {
            prompterWindow.webContents.send('control-playback', state);
        }
    });

    ipcMain.on('control-restart', () => {
        controlWindow?.webContents.send('playback-state-changed', false);
        prompterWindow?.webContents.send('playback-control', { playing: false, restart: true });
    });

    ipcMain.on('minimize-control-window', () => {
        if (controlWindow && !controlWindow.isDestroyed()) {
            controlWindow.minimize();
        }
    });

    ipcMain.on('playback-state-changed', (event, state) => {
        if (controlWindow) {
            controlWindow.webContents.send('playback-state-changed', state);
        }
    });

    ipcMain.on('toggle-always-on-top', (event, state) => {
        saveSettings({ alwaysOnTop: state });
        if (prompterWindow) {
            prompterWindow.setAlwaysOnTop(state);
        }
    });

    ipcMain.on('request-hydration', (event) => {
        const win = BrowserWindow.fromWebContents(event.sender);
        hydrateWindow(win);
    });

    const registerHotkeys = (settings) => {
        globalShortcut.unregisterAll();

        const safeRegister = (accelerator, channel) => {
            if (!accelerator) return;
            try {
                const ok = globalShortcut.register(accelerator, () => {
                    if (prompterWindow) prompterWindow.webContents.send(channel);
                });
                if (!ok) {
                    console.warn('Failed to register hotkey:', accelerator);
                }
            } catch (err) {
                console.warn('Invalid hotkey:', accelerator, err);
            }
        };

        safeRegister(settings.hotkeyPlayPause || 'F9', 'hotkey-toggle-play');
        safeRegister('F10', 'hotkey-speed-up');
        safeRegister('F11', 'hotkey-slow-down');
        safeRegister('Control+=', 'hotkey-font-up');
        safeRegister('Control+-', 'hotkey-font-down');
        safeRegister('Control+Shift+T', 'hotkey-toggle-on-top');
        safeRegister('Control+Shift+C', 'hotkey-toggle-click-through');
        safeRegister('Alt+Down', 'hotkey-next-bookmark');
        safeRegister('Alt+Up', 'hotkey-prev-bookmark');
    };

    registerHotkeys(getSettings());
});

app.on('will-quit', () => {
    isQuitting = true;
    globalShortcut.unregisterAll();
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createControlWindow();
    }
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
