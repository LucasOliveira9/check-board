import { useEffect, useCallback, useRef } from "react";
import { TBoard } from "../types/board";
import BoardRuntime from "../engine/boardRuntime/boardRuntime";

const Board: React.FC<TBoard> = ({
  boardRuntime,
  boardRef,
  staticPiecesRef,
  overlayRef,
  underlayRef,
  dynamicPiecesRef,
  size,
  onMount,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      boardRuntime.current?.boardEvents.OnPointerDown(e);
    },
    [boardRuntime],
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      boardRuntime.current?.boardEvents.onPointerMove(e);
    },
    [boardRuntime],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      boardRuntime.current?.boardEvents.onPointerUp(e);
    },
    [boardRuntime],
  );

  const handlePointerLeave = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      boardRuntime.current?.boardEvents.onPointerLeave(e);
    },
    [boardRuntime],
  );

  const handlePointerCancel = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      boardRuntime.current?.boardEvents.onPointerCancel(e);
    },
    [boardRuntime],
  );

  const handleLostPointerCapture = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      boardRuntime.current?.boardEvents.onLostPointerCapture(e);
    },
    [boardRuntime],
  );

  // A long press on touch screens would otherwise open the context menu.
  const preventContextMenu = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => e.preventDefault(),
    [],
  );

  useEffect(() => {
    onMount.current = (runtime) => {
      runtime.setOnResize((size) => {
        const container = containerRef.current;
        if (!container) return;
        container.style.width = `${size}px`;
        container.style.height = `${size}px`;
      });
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        position: "relative",
        width: size,
        height: size,
      }}
    >
      <canvas
        ref={boardRef}
        width={size}
        height={size}
        style={{
          display: "block",
          position: "absolute",
          top: 0,
          left: 0,
          pointerEvents: "none",
          zIndex: 1,
        }}
      />
      <canvas
        ref={staticPiecesRef}
        width={size}
        height={size}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          background: "transparent",
          zIndex: 2,
          touchAction: "none",
          userSelect: "none",
          WebkitUserSelect: "none",
          WebkitTouchCallout: "none",
          WebkitTapHighlightColor: "transparent",
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handleLostPointerCapture}
        onContextMenu={preventContextMenu}
      />
      <canvas
        ref={overlayRef}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          background: "transparent",
          pointerEvents: "none",
          zIndex: 1,
        }}
        width={size}
        height={size}
      />
      <canvas
        ref={underlayRef}
        width={size}
        height={size}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          background: "transparent",
          zIndex: 3,
          pointerEvents: "none",
        }}
      />
      <canvas
        ref={dynamicPiecesRef}
        width={size}
        height={size}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          background: "transparent",
          zIndex: 4,
          pointerEvents: "none",
        }}
      />
    </div>
  );
};

export default Board;
