import BoardRuntime from "./boardRuntime";

type TPointerEvent = React.PointerEvent<HTMLCanvasElement>;

/**
 * Entry point for pointer input (mouse, touch and pen).
 *
 * Only one pointer drives the board at a time: the primary pointer that
 * pressed it. That pointer is captured, so a drag keeps following it even
 * when it leaves the canvas, and every other pointer (a second finger,
 * a right click) is ignored until it is released.
 */
class BoardEvents {
  private activePointerId: number | null = null;

  constructor(protected boardRuntime: BoardRuntime) {
    this.boardRuntime = boardRuntime;
  }

  destroy() {
    for (const key of Object.getOwnPropertyNames(this)) {
      (this as any)[key] = null;
    }
  }

  private isActivePointer(e: TPointerEvent) {
    return this.activePointerId === e.pointerId;
  }

  private capture(e: TPointerEvent) {
    this.activePointerId = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // The pointer may already be gone (e.g. a very short tap).
    }
  }

  private release(e: TPointerEvent) {
    this.activePointerId = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId))
        e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Nothing to release.
    }
  }

  OnPointerDown(e: TPointerEvent) {
    if (!e.isPrimary || this.activePointerId !== null) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (this.boardRuntime.getIsMoving()) return;

    // Stops text selection and native image dragging while moving a piece.
    if (e.pointerType === "mouse") e.preventDefault();

    this.capture(e);
    this.boardRuntime.getEventEmitter().emit("onPointerDown");
    this.boardRuntime.helpers.pointerEventsHelper.startPress(e);
  }

  onPointerMove(e: TPointerEvent) {
    if (this.boardRuntime.getIsMoving()) return;
    const pointer = this.boardRuntime.helpers.pointerEventsHelper;

    if (this.activePointerId === null) {
      // Hover only makes sense for pointers that can hover.
      if (e.isPrimary && e.pointerType !== "touch") {
        this.boardRuntime.getEventEmitter().emit("onPointerMove");
        pointer.handlePieceHover(e);
      }
      return;
    }

    if (!this.isActivePointer(e)) return;
    this.boardRuntime.getEventEmitter().emit("onPointerMove");
    pointer.handleGrab(e);
  }

  onPointerUp(e: TPointerEvent) {
    if (!this.isActivePointer(e)) return;
    this.release(e);
    this.boardRuntime.helpers.pointerEventsHelper.handlePointerUp(e);
    if (this.boardRuntime.getIsMoving()) return;
    this.boardRuntime.getEventEmitter().emit("onPointerUp");
  }

  /** The browser took the pointer away (scroll gesture, alert, tab switch). */
  onPointerCancel(e: TPointerEvent) {
    if (!this.isActivePointer(e)) return;
    this.release(e);
    this.boardRuntime.helpers.pointerEventsHelper.cancelPress();
  }

  onLostPointerCapture(e: TPointerEvent) {
    // pointerup clears the active pointer first, so reaching this means the
    // capture was lost without a release: treat it as a cancel.
    if (!this.isActivePointer(e)) return;
    this.activePointerId = null;
    this.boardRuntime.helpers.pointerEventsHelper.cancelPress();
  }

  onPointerLeave(e: TPointerEvent) {
    // A captured pointer is handled by up/cancel; a touch "leaves" every time
    // the finger is lifted, which is not a real leave.
    if (this.activePointerId !== null || e.pointerType === "touch") return;
    if (this.boardRuntime.getIsMoving()) return;
    this.boardRuntime.helpers.pointerEventsHelper.handlePointerLeave();
  }
}
export default BoardEvents;
