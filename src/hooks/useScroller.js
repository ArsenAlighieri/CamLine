import { useEffect, useRef } from 'react';

export function useScroller(scrollerRef, { isPlaying, speedPixelsPerSecond, loopStart, loopEnd }) {
    const requestRef = useRef();
    const lastTimeRef = useRef();

    useEffect(() => {
        const animate = (time) => {
            if (!lastTimeRef.current) lastTimeRef.current = time;
            const deltaMs = time - lastTimeRef.current;
            lastTimeRef.current = time;

            if (scrollerRef.current && isPlaying) {
                const speed = Number.isFinite(speedPixelsPerSecond) ? speedPixelsPerSecond : 0;
                const deltaSeconds = deltaMs / 1000;
                scrollerRef.current.scrollTop += speed * deltaSeconds;

                if (loopStart !== null && loopEnd !== null && scrollerRef.current.scrollTop >= loopEnd) {
                    scrollerRef.current.scrollTop = loopStart;
                }
            }

            requestRef.current = requestAnimationFrame(animate);
        };

        requestRef.current = requestAnimationFrame(animate);
        return () => {
            cancelAnimationFrame(requestRef.current);
            lastTimeRef.current = null;
        };
    }, [isPlaying, speedPixelsPerSecond, loopStart, loopEnd]);
}
