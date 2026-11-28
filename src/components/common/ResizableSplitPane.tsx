import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GripVertical } from 'lucide-react';
import { cn } from '@/src/utils/cn';

interface ResizableSplitPaneProps {
  left: React.ReactNode;
  right: React.ReactNode;
  initialLeftPercent?: number;
  minLeftPercent?: number;
  maxLeftPercent?: number;
  className?: string;
}

export function ResizableSplitPane({
  left,
  right,
  initialLeftPercent = 54,
  minLeftPercent = 32,
  maxLeftPercent = 72,
  className,
}: ResizableSplitPaneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [leftPercent, setLeftPercent] = useState(initialLeftPercent);
  const [dragging, setDragging] = useState(false);

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!dragging || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const rawPct = ((e.clientX - rect.left) / rect.width) * 100;
      const clamped = Math.max(minLeftPercent, Math.min(maxLeftPercent, rawPct));
      setLeftPercent(clamped);
    },
    [dragging, minLeftPercent, maxLeftPercent],
  );

  const handleMouseUp = useCallback(() => {
    setDragging(false);
  }, []);

  useEffect(() => {
    if (!dragging) return;
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [dragging, handleMouseMove, handleMouseUp]);

  return (
    <div
      ref={containerRef}
      className={cn(
        'flex flex-col lg:flex-row items-stretch rounded-md border border-border bg-card overflow-hidden',
        dragging && 'select-none',
        className,
      )}
    >
      <div
        className="min-w-0 lg:shrink-0 overflow-auto"
        style={{ flexBasis: `${leftPercent}%` }}
      >
        {left}
      </div>

      <button
        type="button"
        aria-label="Resize workspace panels"
        onMouseDown={() => setDragging(true)}
        onDoubleClick={() => setLeftPercent(initialLeftPercent)}
        title="Drag to resize panels (double-click to reset)"
        className="hidden lg:flex w-2 shrink-0 items-center justify-center border-x border-border bg-muted/60 hover:bg-primary/15 cursor-col-resize transition-colors"
      >
        <GripVertical className="h-4 w-4 text-muted-foreground" />
      </button>

      <div className="min-w-0 flex-1 overflow-auto border-t border-border lg:border-t-0">
        {right}
      </div>
    </div>
  );
}
