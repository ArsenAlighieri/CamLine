import { useEffect, useMemo, useRef, useState } from 'react';

const fallbackSettings = {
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
    backgroundColor: '#000000',
    backgroundOpacity: 0.0,
    focusBandEnabled: false,
    focusBandIntensity: 0.2,
    textAlignment: 'center',
    dockMode: 'UnderCamera',
    cameraPosition: 'center',
    cameraXOffset: 0,
    cameraTopMargin: 0,
    monitorId: null,
    prompterBounds: { width: 800, height: 150, x: null, y: null }
};

export default function Dashboard() {
    const [text, setText] = useState('Welcome to CamLine Teleprompter.\n\nEdit this text and click "Start Prompt" to begin.');
    const [isPlaying, setIsPlaying] = useState(false);
    const [settings, setSettings] = useState(fallbackSettings);
    const [displays, setDisplays] = useState([]);
    const [listeningHotkey, setListeningHotkey] = useState(false);
    const textareaRef = useRef(null);

    useEffect(() => {
        const load = async () => {
            const loadedSettings = await window.electronAPI?.invoke('get-settings');
            if (loadedSettings) setSettings(loadedSettings);
            const d = await window.electronAPI?.invoke('get-displays');
            if (d) setDisplays(d);
        };
        load();
        window.electronAPI?.send('request-hydration');
    }, []);

    const updateSettings = (partial) => {
        setSettings(prev => {
            const next = { ...prev, ...partial };
            window.electronAPI?.send('update-settings', partial);
            return next;
        });
    };

    const normalizeKey = (e) => {
        if (e.key === ' ' || e.code === 'Space') return 'Space';
        if (/^F\d+$/i.test(e.key)) return e.key.toUpperCase();
        const map = {
            ArrowUp: 'Up',
            ArrowDown: 'Down',
            ArrowLeft: 'Left',
            ArrowRight: 'Right',
            Escape: 'Esc',
            Enter: 'Enter',
            Tab: 'Tab',
            Backspace: 'Backspace',
            Delete: 'Delete',
            Home: 'Home',
            End: 'End',
            PageUp: 'PageUp',
            PageDown: 'PageDown',
            Insert: 'Insert'
        };
        if (map[e.key]) return map[e.key];
        if (e.key && e.key.length === 1) return e.key.toUpperCase();
        return e.key;
    };

    useEffect(() => {
        if (!listeningHotkey) return;
        const handler = (e) => {
            e.preventDefault();
            e.stopPropagation();
            const key = normalizeKey(e);
            if (!key || ['Shift', 'Control', 'Alt', 'Meta'].includes(key)) return;
            const parts = [];
            if (e.ctrlKey) parts.push('Ctrl');
            if (e.altKey) parts.push('Alt');
            if (e.shiftKey) parts.push('Shift');
            if (e.metaKey) parts.push('Super');
            parts.push(key);
            const accelerator = parts.join('+');
            updateSettings({ hotkeyPlayPause: accelerator });
            setListeningHotkey(false);
        };
        window.addEventListener('keydown', handler, true);
        return () => window.removeEventListener('keydown', handler, true);
    }, [listeningHotkey]);

    useEffect(() => {
        window.electronAPI?.send('update-script', text);
    }, [text]);

    useEffect(() => {
        const removeSync = window.electronAPI?.on('playback-state-changed', (state) => {
            setIsPlaying(state);
            if (state) {
                window.electronAPI?.send('minimize-control-window');
            }
        });
        return () => removeSync?.();
    }, []);

    const togglePlay = () => {
        const newState = !isPlaying;
        setIsPlaying(newState);
        window.electronAPI?.send('control-playback', newState);
    };

    const restartFromBeginning = () => {
        setIsPlaying(false);
        window.electronAPI?.send('control-playback', false);
        window.electronAPI?.send('control-restart');
    };

    const handleSpeedChange = (e) => {
        const val = parseInt(e.target.value);
        if (settings.scrollSpeedMode === 'WPM') {
            updateSettings({ wpm: val });
        } else {
            updateSettings({ pixelsPerSecond: val });
        }
    };

    const addBookmark = () => {
        const el = textareaRef.current;
        if (!el) return;
        const pos = el.selectionStart ?? 0;
        const next = [...settings.bookmarks, pos].sort((a, b) => a - b);
        updateSettings({ bookmarks: next, currentBookmarkIndex: Math.max(0, next.length - 1) });
    };

    const updateCursorIndex = () => {
        const el = textareaRef.current;
        if (!el) return;
        const pos = el.selectionStart ?? 0;
        updateSettings({ cursorIndex: pos });
    };

    const removeBookmark = () => {
        if (!settings.bookmarks.length) return;
        const idx = settings.currentBookmarkIndex ?? 0;
        const next = settings.bookmarks.filter((_, i) => i !== idx);
        updateSettings({ bookmarks: next, currentBookmarkIndex: Math.max(0, idx - 1) });
    };

    const bookmarkLabel = useMemo(() => {
        if (!settings.bookmarks.length) return 'No bookmarks';
        return `Bookmark ${settings.currentBookmarkIndex + 1} / ${settings.bookmarks.length}`;
    }, [settings.bookmarks, settings.currentBookmarkIndex]);

    return (
        <div className="app-root">
            <header className="app-header">
                <h1 className="app-title">CamLine</h1>
                <div className="app-actions">
                    <span className="chip">{bookmarkLabel}</span>
                    <button
                        onClick={restartFromBeginning}
                        className="button button-ghost"
                    >
                        Start From Beginning
                    </button>
                    <button
                        onClick={togglePlay}
                        className={`button ${isPlaying ? 'button-danger' : 'button-primary'}`}
                    >
                        {isPlaying ? 'Pause' : 'Play'}
                    </button>
                </div>
            </header>

            <main className="app-main">
                <aside className="sidebar">
                    <h2 className="section-title">Settings</h2>

                    <div className="field">
                        <label className="field-label">Speed Mode</label>
                        <select
                            className="field-select"
                            value={settings.scrollSpeedMode}
                            onChange={(e) => updateSettings({ scrollSpeedMode: e.target.value })}
                        >
                            <option value="PixelsPerSecond">Pixels Per Second</option>
                            <option value="WPM">Words Per Minute</option>
                        </select>
                    </div>

                    <div className="field">
                        <label className="field-label">
                            Scroll Speed
                            <span>
                                {settings.scrollSpeedMode === 'WPM'
                                    ? `${settings.wpm} wpm`
                                    : `${settings.pixelsPerSecond} px/s`}
                            </span>
                        </label>
                        <input
                            type="range"
                            min="10"
                            max="300"
                            value={settings.scrollSpeedMode === 'WPM' ? settings.wpm : settings.pixelsPerSecond}
                            onChange={handleSpeedChange}
                            className="range"
                        />
                    </div>

                    <div className="field">
                        <label className="field-label">Start From</label>
                        <select
                            className="field-select"
                            value={settings.startFrom}
                            onChange={(e) => updateSettings({ startFrom: e.target.value })}
                        >
                            <option value="Top">Top</option>
                            <option value="Cursor">Cursor</option>
                            <option value="Bookmark">Bookmark</option>
                        </select>
                    </div>

                    <label className="toggle">
                        <input
                            type="checkbox"
                            checked={settings.loopEnabled}
                            onChange={(e) => updateSettings({ loopEnabled: e.target.checked })}
                        />
                        <span>Loop Between Bookmarks</span>
                    </label>

                    <div className="bookmark-actions">
                        <button onClick={addBookmark} className="button button-primary">
                            Add Bookmark
                        </button>
                        <button onClick={removeBookmark} className="button button-ghost">
                            Remove
                        </button>
                    </div>

                    <div className="field">
                        <label className="field-label">Font Family</label>
                        <input
                            type="text"
                            className="field-input"
                            value={settings.fontFamily}
                            onChange={(e) => updateSettings({ fontFamily: e.target.value })}
                        />
                    </div>

                    <div className="field">
                        <label className="field-label">
                            Font Size
                            <span>{settings.fontSize}px</span>
                        </label>
                        <input
                            type="range"
                            min="16"
                            max="96"
                            value={settings.fontSize}
                            onChange={(e) => updateSettings({ fontSize: parseInt(e.target.value) })}
                            className="range"
                        />
                    </div>

                    <div className="field">
                        <label className="field-label">
                            Line Height
                            <span>{settings.lineHeight}</span>
                        </label>
                        <input
                            type="range"
                            min="1"
                            max="2"
                            step="0.05"
                            value={settings.lineHeight}
                            onChange={(e) => updateSettings({ lineHeight: parseFloat(e.target.value) })}
                            className="range"
                        />
                    </div>

                    <div className="field">
                        <label className="field-label">Text / Background</label>
                        <div className="bookmark-actions">
                            <label className="field-label">
                                Text Color
                                <input
                                    type="color"
                                    className="field-input"
                                    value={settings.textColor}
                                    onChange={(e) => updateSettings({ textColor: e.target.value })}
                                />
                            </label>
                            <label className="field-label">
                                Background
                                <input
                                    type="color"
                                    className="field-input"
                                    value={settings.backgroundColor}
                                    onChange={(e) => updateSettings({ backgroundColor: e.target.value })}
                                />
                            </label>
                        </div>
                    </div>

                    <div className="field">
                        <label className="field-label">
                            Background Opacity
                            <span>{settings.backgroundOpacity}</span>
                        </label>
                        <input
                            type="range"
                            min="0"
                            max="1"
                            step="0.05"
                            value={settings.backgroundOpacity}
                            onChange={(e) => updateSettings({ backgroundOpacity: parseFloat(e.target.value) })}
                            className="range"
                        />
                    </div>

                    <label className="toggle">
                        <input
                            type="checkbox"
                            checked={settings.alwaysOnTop}
                            onChange={(e) => updateSettings({ alwaysOnTop: e.target.checked })}
                        />
                        <span>Always On Top</span>
                    </label>

                    <label className="toggle">
                        <input
                            type="checkbox"
                            checked={settings.clickThrough}
                            onChange={(e) => updateSettings({ clickThrough: e.target.checked })}
                        />
                        <span>Click-Through Mode</span>
                    </label>

                    <div className="field">
                        <label className="field-label">
                            Play/Pause Hotkey
                            <span>{settings.hotkeyPlayPause}</span>
                        </label>
                        <div className="bookmark-actions">
                            <button
                                className={`button ${listeningHotkey ? 'button-danger' : 'button-primary'}`}
                                onClick={() => setListeningHotkey(true)}
                            >
                                {listeningHotkey ? 'Press Keys…' : 'Bind Hotkey'}
                            </button>
                            <button
                                className="button button-ghost"
                                onClick={() => updateSettings({ hotkeyPlayPause: '' })}
                            >
                                Clear
                            </button>
                        </div>
                    </div>

                    <div className="field">
                        <label className="field-label">Monitor</label>
                        <select
                            className="field-select"
                            value={settings.monitorId ?? ''}
                            onChange={(e) => updateSettings({ monitorId: e.target.value ? parseInt(e.target.value) : null })}
                        >
                            <option value="">Primary Display</option>
                            {displays.map(d => (
                                <option key={d.id} value={d.id}>Display {d.id} ({d.bounds.width}x{d.bounds.height})</option>
                            ))}
                        </select>
                    </div>

                    <div className="field">
                        <label className="field-label">Dock Mode</label>
                        <select
                            className="field-select"
                            value={settings.dockMode}
                            onChange={(e) => updateSettings({ dockMode: e.target.value })}
                        >
                            <option value="UnderCamera">Under Camera</option>
                            <option value="None">Free Position</option>
                        </select>
                    </div>

                    <div className="field">
                        <label className="field-label">Camera Position</label>
                        <select
                            className="field-select"
                            value={settings.cameraPosition}
                            onChange={(e) => updateSettings({ cameraPosition: e.target.value })}
                        >
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            <option value="right">Right</option>
                        </select>
                    </div>

                    <div className="field">
                        <label className="field-label">
                            Camera X Offset
                            <span>{settings.cameraXOffset}px</span>
                        </label>
                        <input
                            type="range"
                            min="-400"
                            max="400"
                            value={settings.cameraXOffset}
                            onChange={(e) => updateSettings({ cameraXOffset: parseInt(e.target.value) })}
                            className="range"
                        />
                    </div>

                    <div className="field">
                        <label className="field-label">
                            Top Margin
                            <span>{settings.cameraTopMargin}px</span>
                        </label>
                        <input
                            type="range"
                            min="0"
                            max="200"
                            value={settings.cameraTopMargin}
                            onChange={(e) => updateSettings({ cameraTopMargin: parseInt(e.target.value) })}
                            className="range"
                        />
                    </div>

                    <div className="field">
                        <label className="field-label">Prompt Size</label>
                        <div className="bookmark-actions">
                            <input
                                type="number"
                                className="field-input"
                                value={settings.prompterBounds.width}
                                onChange={(e) => updateSettings({ prompterBounds: { ...settings.prompterBounds, width: parseInt(e.target.value || '0') } })}
                            />
                            <input
                                type="number"
                                className="field-input"
                                value={settings.prompterBounds.height}
                                onChange={(e) => updateSettings({ prompterBounds: { ...settings.prompterBounds, height: parseInt(e.target.value || '0') } })}
                            />
                        </div>
                    </div>
                </aside>

                <div className="editor">
                    <textarea
                        ref={textareaRef}
                        className="editor-textarea"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        onClick={updateCursorIndex}
                        onKeyUp={updateCursorIndex}
                        spellCheck="false"
                    />
                </div>
            </main>
        </div>
    );
}
