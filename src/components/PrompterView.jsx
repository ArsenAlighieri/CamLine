import { useEffect, useMemo, useRef, useState } from 'react';
import { useScroller } from '../hooks/useScroller';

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
    fontFamily: 'Segoe UI',
    fontSize: 36,
    lineHeight: 1.4,
    textColor: '#ffffff',
    backgroundColor: 'linear-gradient(180deg, rgba(15, 23, 42, 0.90) 0%, rgba(2, 6, 23, 0.98) 100%)',
    backgroundOpacity: 0.85,
    focusBandEnabled: false,
    focusBandIntensity: 0.2,
    textAlignment: 'center'
};

const hexToRgba = (hex, alpha) => {
    if (!hex || hex[0] !== '#') return hex;
    const val = hex.replace('#', '');
    const full = val.length === 3
        ? val.split('').map(c => c + c).join('')
        : val.padEnd(6, '0').slice(0, 6);
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

export default function PrompterView() {
    const scrollerRef = useRef(null);
    const contentRef = useRef(null);
    const measureRef = useRef(null);
    const hasStartedRef = useRef(false);
    const lastScrollRef = useRef(0);
    const [text, setText] = useState('Welcome to CamLine Teleprompter.\n\nEdit this text and click "Start Prompt" to begin.');
    const [settings, setSettings] = useState(fallbackSettings);
    const [isPlaying, setIsPlaying] = useState(false);
    const [loopRange, setLoopRange] = useState({ start: null, end: null });
    const [scrollWidth, setScrollWidth] = useState(800);

    const applySettings = (partial, broadcast = true) => {
        setSettings(prev => ({ ...prev, ...partial }));
        if (broadcast) window.electronAPI?.send('update-settings', partial);
    };

    useEffect(() => {
        const load = async () => {
            const loaded = await window.electronAPI?.invoke('get-settings');
            if (loaded) {
                // Migration: If background is old default (black or slate), update to new gradient
                if (loaded.backgroundColor === '#000000' || loaded.backgroundColor === '#0f172a') {
                    const newGradient = 'linear-gradient(180deg, rgba(15, 23, 42, 0.90) 0%, rgba(2, 6, 23, 0.98) 100%)';
                    loaded.backgroundColor = newGradient;
                    applySettings({ backgroundColor: newGradient });
                }
                setSettings(loaded);
            }
        };
        load();
        window.electronAPI?.send('request-hydration');
    }, []);

    useEffect(() => {
        // Clear global body background to ensure transparency works for the notch
        const originalBackground = document.body.style.background;
        document.body.style.background = 'transparent';
        let observer;
        const updateWidth = () => {
            if (scrollerRef.current) setScrollWidth(scrollerRef.current.clientWidth || 800);
        };
        updateWidth();
        if (scrollerRef.current && 'ResizeObserver' in window) {
            observer = new ResizeObserver(updateWidth);
            observer.observe(scrollerRef.current);
        } else {
            window.addEventListener('resize', updateWidth);
        }

        const removeScript = window.electronAPI?.on('update-script', (newText) => {
            setText(newText);
        });
        const removeControl = window.electronAPI?.on('control-playback', (state) => {
            setIsPlaying(state);
        });
        const removeRestart = window.electronAPI?.on('control-restart', () => {
            if (scrollerRef.current) {
                scrollerRef.current.scrollTop = 0;
                lastScrollRef.current = 0;
                hasStartedRef.current = false;
            }
        });
        const removeSettings = window.electronAPI?.on('update-settings', (partial) => {
            setSettings(prev => ({ ...prev, ...partial }));
        });

        const removeHotkey = window.electronAPI?.on('hotkey-toggle-play', () => {
            setIsPlaying(prev => !prev);
        });
        const removeSpeedUp = window.electronAPI?.on('hotkey-speed-up', () => {
            if (settings.scrollSpeedMode === 'WPM') {
                applySettings({ wpm: Math.min(300, settings.wpm + 10) });
            } else {
                applySettings({ pixelsPerSecond: Math.min(300, settings.pixelsPerSecond + 10) });
            }
        });
        const removeSpeedDown = window.electronAPI?.on('hotkey-slow-down', () => {
            if (settings.scrollSpeedMode === 'WPM') {
                applySettings({ wpm: Math.max(10, settings.wpm - 10) });
            } else {
                applySettings({ pixelsPerSecond: Math.max(10, settings.pixelsPerSecond - 10) });
            }
        });
        const removeFontUp = window.electronAPI?.on('hotkey-font-up', () => {
            applySettings({ fontSize: Math.min(96, settings.fontSize + 2) });
        });
        const removeFontDown = window.electronAPI?.on('hotkey-font-down', () => {
            applySettings({ fontSize: Math.max(16, settings.fontSize - 2) });
        });
        const removeOnTop = window.electronAPI?.on('hotkey-toggle-on-top', () => {
            applySettings({ alwaysOnTop: !settings.alwaysOnTop });
        });
        const removeClickThrough = window.electronAPI?.on('hotkey-toggle-click-through', () => {
            applySettings({ clickThrough: !settings.clickThrough });
        });
        const removeNextBookmark = window.electronAPI?.on('hotkey-next-bookmark', () => {
            if (!settings.bookmarks.length) return;
            const nextIndex = (settings.currentBookmarkIndex + 1) % settings.bookmarks.length;
            applySettings({ currentBookmarkIndex: nextIndex });
            jumpToBookmark(nextIndex);
        });
        const removePrevBookmark = window.electronAPI?.on('hotkey-prev-bookmark', () => {
            if (!settings.bookmarks.length) return;
            const nextIndex = (settings.currentBookmarkIndex - 1 + settings.bookmarks.length) % settings.bookmarks.length;
            applySettings({ currentBookmarkIndex: nextIndex });
            jumpToBookmark(nextIndex);
        });

        return () => {
            document.body.style.background = originalBackground || '';
            if (observer) observer.disconnect();
            window.removeEventListener('resize', updateWidth);
            removeScript?.();
            removeControl?.();
            removeRestart?.();
            removeSettings?.();
            removeHotkey?.();
            removeSpeedUp?.();
            removeSpeedDown?.();
            removeFontUp?.();
            removeFontDown?.();
            removeOnTop?.();
            removeClickThrough?.();
            removeNextBookmark?.();
            removePrevBookmark?.();
        };
    }, [settings]);

    useEffect(() => {
        window.electronAPI?.send('playback-state-changed', isPlaying);
        if (!isPlaying && scrollerRef.current) {
            lastScrollRef.current = scrollerRef.current.scrollTop;
        }
    }, [isPlaying]);

    const lineHeightPx = settings.fontSize * settings.lineHeight;
    const charWidth = settings.fontSize * 0.6;
    const charsPerLine = Math.max(10, Math.floor((scrollWidth || 800) / charWidth));
    const charsPerSecond = (settings.wpm * 5) / 60;
    const wpmPixelsPerSecond = (charsPerSecond / charsPerLine) * lineHeightPx;
    const pixelsPerSecond = settings.scrollSpeedMode === 'WPM'
        ? wpmPixelsPerSecond
        : settings.pixelsPerSecond;
    const safePixelsPerSecond = Number.isFinite(pixelsPerSecond) ? pixelsPerSecond : 0;

    useScroller(scrollerRef, { isPlaying, speedPixelsPerSecond: safePixelsPerSecond, loopStart: loopRange.start, loopEnd: loopRange.end });

    const getPaddingTop = () => {
        if (!contentRef.current) return 0;
        const style = window.getComputedStyle(contentRef.current);
        return parseFloat(style.paddingTop || '0');
    };

    const getScrollTopForIndex = (index) => {
        if (!measureRef.current || !scrollerRef.current) return 0;
        measureRef.current.textContent = text.slice(0, index);
        const height = measureRef.current.getBoundingClientRect().height;
        const anchor = scrollerRef.current.clientHeight * 0.45;
        return Math.max(0, getPaddingTop() + height - anchor);
    };

    const jumpToBookmark = (idx) => {
        if (!settings.bookmarks.length || !scrollerRef.current) return;
        const index = settings.bookmarks[idx] ?? 0;
        scrollerRef.current.scrollTop = getScrollTopForIndex(index);
    };

    const computeLoopRange = () => {
        if (!settings.loopEnabled || settings.bookmarks.length < 2) {
            setLoopRange({ start: null, end: null });
            return;
        }
        const startIdx = settings.currentBookmarkIndex % settings.bookmarks.length;
        const endIdx = (startIdx + 1) % settings.bookmarks.length;
        const startPos = settings.bookmarks[startIdx];
        const endPos = settings.bookmarks[endIdx];
        const start = getScrollTopForIndex(startPos);
        const end = getScrollTopForIndex(endPos);
        setLoopRange({ start, end: Math.max(end, start + 10) });
    };

    useEffect(() => {
        computeLoopRange();
    }, [settings.loopEnabled, settings.bookmarks, settings.currentBookmarkIndex, text, scrollWidth, settings.fontSize, settings.lineHeight]);

    useEffect(() => {
        if (!isPlaying || !scrollerRef.current) return;
        if (hasStartedRef.current) {
            scrollerRef.current.scrollTop = lastScrollRef.current || scrollerRef.current.scrollTop || 0;
            return;
        }
        if (settings.startFrom === 'Cursor') {
            scrollerRef.current.scrollTop = getScrollTopForIndex(settings.cursorIndex || 0);
        } else if (settings.startFrom === 'Bookmark' && settings.bookmarks.length) {
            jumpToBookmark(settings.currentBookmarkIndex || 0);
        } else {
            scrollerRef.current.scrollTop = 0;
        }
        hasStartedRef.current = true;
    }, [isPlaying]);

    useEffect(() => {
        hasStartedRef.current = false;
    }, [text, settings.startFrom, settings.currentBookmarkIndex, settings.cursorIndex]);

    const background = settings.backgroundColor && settings.backgroundColor.startsWith('linear-gradient')
        ? settings.backgroundColor
        : (settings.backgroundColor && settings.backgroundOpacity !== undefined
            ? hexToRgba(settings.backgroundColor, settings.backgroundOpacity)
            : settings.backgroundColor);

    return (
        <div className={`prompter-root ${settings.clickThrough ? 'prompter-clickthrough' : ''}`}>
            <div
                className="prompter-notch-wrapper"
                style={{ backgroundColor: background }}
            >
                <div className="prompter-drag"></div>

                {settings.focusBandEnabled && (
                    <div
                        className="prompter-focus"
                        style={{ background: `rgba(255,255,255,${settings.focusBandIntensity})` }}
                    />
                )}

                <div ref={scrollerRef} className="prompter-scroll">
                    <div
                        ref={contentRef}
                        className="prompter-content"
                        style={{
                            fontFamily: settings.fontFamily,
                            fontSize: `${settings.fontSize}px`,
                            lineHeight: settings.lineHeight,
                            color: settings.textColor,
                            textAlign: settings.textAlignment
                        }}
                    >
                        <p className="prompter-text">{text}</p>
                    </div>
                </div>

                {/* <div className="prompter-glass"></div> */}
                <div className="prompter-vignette"></div>
            </div>

            <div
                ref={measureRef}
                className="prompter-measure"
                style={{
                    width: `${scrollWidth}px`,
                    fontFamily: settings.fontFamily,
                    fontSize: `${settings.fontSize}px`,
                    lineHeight: settings.lineHeight,
                    fontWeight: 700
                }}
            />
        </div>
    );
}
