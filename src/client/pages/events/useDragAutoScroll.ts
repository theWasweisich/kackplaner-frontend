import * as React from "react";

interface DragEventInfo {
    jsEvent?: MouseEvent | TouchEvent | PointerEvent | UIEvent;
}

interface UseDragAutoScrollHookValue {
    onEventDragStart: (info?: DragEventInfo) => void;
    onEventDragStop: () => void;
}

const EDGE_ZONE_PX = 64;
const MAX_SCROLL_PX = 7;

function getClientY(e: Event | undefined): number | null {
    if (!e) return null;
    if ("touches" in e && (e as TouchEvent).touches.length > 0) {
        return (e as TouchEvent).touches[0].clientY;
    }
    if ("clientY" in e && typeof (e as MouseEvent).clientY === "number") {
        return (e as MouseEvent).clientY;
    }
    return null;
}

function isScrollable(element: HTMLElement): boolean {
    if (element.scrollHeight - element.clientHeight <= 1) return false;
    const { overflowY } = window.getComputedStyle(element);
    return ["auto", "scroll", "overlay"].includes(overflowY);
}

function findTimeGridScroller(root: HTMLElement): HTMLElement | null {
    let best: HTMLElement | null = null;
    let maxOverflow = 0;

    const candidates: HTMLElement[] = [root, ...root.querySelectorAll<HTMLElement>("*")];

    for (let element of candidates) {
        if (!isScrollable(element)) continue;

        const overflow = element.scrollHeight - element.clientHeight;
        if (overflow > maxOverflow) {
            maxOverflow = overflow;
            best = element;
        }
    }

    if (!best) {
        let parent = root.parentElement;
        while (parent) {
            if (isScrollable(parent)) return parent;
            parent = parent.parentElement;
        }
    }

    return best;
}

export function useDragAutoScroll(containerRef: React.RefObject<HTMLDivElement | null>): UseDragAutoScrollHookValue {
    const cleanupRef = React.useRef<(() => void) | null>(null);

    const stop = React.useCallback(() => {
        cleanupRef.current?.();
        cleanupRef.current = null;
    }, []);

    const start = React.useCallback(() => {
        stop();
        if (containerRef.current === null) return;
        const scroller = findTimeGridScroller(containerRef.current);
        if (scroller === null) {
            console.warn("[useDragAutoScroll] No scrollable container found", containerRef.current);
            return;
        }

        let pointerY: number | null = null;
        let animationFrameId = 0;

        const onPointerMove = (e: Event) => {
            const y = getClientY(e);
            if (y !== null) pointerY = y;
        }

        const checkPointer = () => {
            if (pointerY === null) return;
            const boundingRect = scroller.getBoundingClientRect();

            const bounds = {
                top: boundingRect.top + EDGE_ZONE_PX,
                bottom: boundingRect.bottom - EDGE_ZONE_PX,
            }

            let scrollValue = 0;

            if (pointerY < bounds.top && pointerY >= boundingRect.top - 24) {
                const intensity = Math.min(1, (bounds.top - pointerY) / EDGE_ZONE_PX);
                scrollValue = 1 - Math.ceil(intensity * MAX_SCROLL_PX);
            } else if (pointerY > bounds.bottom) {
                const intensity = Math.min(1, (pointerY - bounds.bottom) / EDGE_ZONE_PX);
                scrollValue = Math.ceil(intensity * MAX_SCROLL_PX);
            }

            if (scrollValue !== 0) {
                scroller.scrollTop += scrollValue;
            }
        }

        const tick = () => {
            if (pointerY !== null) checkPointer();
            animationFrameId = window.requestAnimationFrame(tick);
        }

        const eventListenerMap = new Map<keyof WindowEventMap, (event: any) => void>([
            ["pointermove", onPointerMove],
            ["mousemove", onPointerMove],
            ["touchmove", onPointerMove],
            ["pointerup", stop],
            ["touchend", stop],
        ]);

        const listenerOpts: AddEventListenerOptions = { passive: true, capture: true } as const;

        for (const [windowEvent, eventListener] of eventListenerMap) {
            window.addEventListener(windowEvent, eventListener, listenerOpts);
        }

        animationFrameId = window.requestAnimationFrame(tick);

        cleanupRef.current = () => {
            for (let [windowEvent, eventListener] of eventListenerMap) {
                window.removeEventListener(windowEvent, eventListener, listenerOpts);
            }
            window.cancelAnimationFrame(animationFrameId);
        }
    }, [containerRef, stop]);

    React.useEffect(() => stop, [stop]);

    return {
        onEventDragStart: start,
        onEventDragStop: stop,
    }
}