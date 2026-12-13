import { TCanvasCoords, TDrawRegion, TSafeCtx } from "../types/draw";
import { IRenderer } from "../engine/render/interface";
import { TSquare, TFile, TRank, TNotation } from "../types/square";
import { TDeepReadonly } from "../types/utils";
import { TPiece, TPieceBoard, TPieceId } from "../types/piece";
import BoardRuntime from "../engine/boardRuntime/boardRuntime";

class Utils {
  static files = "abcdefgh";
  private static P1 = 73856093;
  private static P2 = 19349663;
  private static P3 = 83492791;
  private static P4 = 1640531513;
  private constructor() {}

  static getHashingNumbers() {
    const { P1, P2, P3, P4 } = this;
    return { P1, P2, P3, P4 };
  }

  static squareToCoords(
    square: TSquare | null,
    squareSize: number,
    isBlackView: boolean
  ) {
    if (square) {
      const file = this.files.indexOf(square.file);
      const rank = square.rank - 1;
      if (!isBlackView) {
        return {
          x: Math.floor(file * squareSize),
          y: Math.floor((7 - rank) * squareSize),
        };
      }
      return {
        x: Math.floor((7 - file) * squareSize),
        y: Math.floor(rank * squareSize),
      };
    }
  }

  static coordsToSquare = (
    x: number,
    y: number,
    squareSize: number,
    isBlackView: boolean
  ): TSquare | null => {
    let file = Math.floor(x / squareSize);
    let rank = 7 - Math.floor(y / squareSize);
    if (file < 0 || file > 7 || rank < 0 || rank > 7) return null;
    if (isBlackView) {
      file = 7 - Math.floor(x / squareSize);
      rank = Math.floor(y / squareSize);
    }
    const file_ = this.files[file] as TFile, //toFile(files[file]),
      rank_ = (rank + 1) as TRank; //toRank(rank + 1);

    if (file_ && rank_)
      return { file: file_, rank: rank_, notation: `${file_}${rank_}` };
    return null;
  };

  static notationToSquare(notation: TNotation): TSquare | null {
    if (!/^[a-h][1-8]$/.test(notation)) return null;

    return {
      file: notation.charAt(0) as TFile,
      rank: Number(notation.charAt(1)) as TRank,
      notation,
    };
  }

  /**
   * Pointer position in board units (0..size), measured from the canvas'
   * content box. The scale factor keeps the result exact when the board is
   * resized by CSS (transforms, zoom, width: 100%) instead of drawn at `size`.
   */
  static getCanvasCoords(
    e: React.PointerEvent<HTMLCanvasElement>,
    size?: number,
  ) {
    const canvas = e.currentTarget;
    const rect = canvas.getBoundingClientRect();
    const borderX = canvas.clientLeft,
      borderY = canvas.clientTop;
    const width = rect.width - borderX * 2;
    const height = rect.height - borderY * 2;
    const scaleX = size && width > 0 ? size / width : 1;
    const scaleY = size && height > 0 ? size / height : 1;

    return {
      offsetX: (e.clientX - rect.left - borderX) * scaleX,
      offsetY: (e.clientY - rect.top - borderY) * scaleY,
    };
  }

  static async asyncHandler(
    fun: (arg: (value: void | PromiseLike<void>) => void) => void
  ): Promise<void> {
    return new Promise<void>((resolve) => {
      fun(resolve);
    });
  }

  static deepFreeze<T>(obj: T): TDeepReadonly<T> {
    const obj_ = structuredClone(obj);
    if (obj_ === null || typeof obj_ !== "object" || Object.isFrozen(obj_))
      return obj_ as TDeepReadonly<T>;

    if (obj_ instanceof Array) {
      obj_.forEach((val, i) => {
        (obj_ as any)[i] = this.deepFreeze(val);
      });
    } else if (obj_ instanceof Map) {
      const entries = Array.from(obj_, ([key, val]) => [
        this.deepFreeze(key),
        this.deepFreeze(val),
      ]);
      obj_.clear();
      entries.forEach(([key, val]) => obj_.set(key, val));
    } else if (obj_ instanceof Set) {
      const values = Array.from(obj_, (val) => this.deepFreeze(val));
      obj_.clear();
      values.forEach((val) => obj_.add(val));
    } else {
      Object.getOwnPropertyNames(obj_).forEach((prop) => {
        const value = (obj_ as any)[prop];
        (obj_ as any)[prop] = this.deepFreeze(value);
      });
    }
    return Object.freeze(obj_) as TDeepReadonly<T>;
  }

  /**
   * Returns only the piece-placement field of a FEN string.
   * Accepts both "rnbqkbnr/.../RNBQKBNR" and full FENs such as
   * "rnbqkbnr/.../RNBQKBNR w KQkq - 0 1" (e.g. the output of chess.js).
   */
  static getFenPlacement(fen: string) {
    if (typeof fen !== "string") return "";
    return fen.trim().split(/\s+/)[0] ?? "";
  }

  static parseFen(fen: string) {
    fen = this.getFenPlacement(fen);

    const isValidFen = this.validateFen(fen);
    if (!isValidFen.status) return {} as Record<TPiece, TNotation[]>;
    const ranks = fen.split("/");
    const isDigit = /^[1-8]$/;
    const isWhite = /^[PNBRQK]$/;
    const files = "abcdefgh";

    const map: Record<TPiece, TNotation[]> = {} as Record<TPiece, TNotation[]>;

    let rankNumber = 8;

    for (const rank of ranks) {
      let fileIndex = 0;
      for (const ch of rank) {
        if (isDigit.test(ch)) {
          fileIndex += Number(ch);
          continue;
        }

        const isWhitePiece = isWhite.test(ch);
        const file_ = files[fileIndex] as TFile;
        const rank_ = rankNumber as TRank;
        const type = `${isWhitePiece ? "w" : "b"}${ch.toUpperCase()}` as TPiece;
        const notation = `${file_}${rank_}` as TNotation;

        if (!map[type]) map[type] = [];
        map[type].push(notation);
        fileIndex++;
      }
      rankNumber--;
    }
    return map;
  }

  static parseBoard(board: Record<TNotation, TPieceBoard>) {
    const files = "abcdefgh";

    let fen = "";
    for (let rank = 8; rank >= 1; rank--) {
      let empty = 0;
      for (const file of files) {
        const sq = `${file}${rank}` as TNotation;
        const piece = board[sq];

        if (piece) {
          if (empty > 0) {
            fen += empty;
            empty = 0;
          }
          const isWhite = piece.type.startsWith("w");
          const ch = isWhite ? piece.type[1] : piece.type[1].toLowerCase();

          fen += ch;
        } else empty++;
      }
      if (empty > 0) fen += empty;
      if (rank !== 1) fen += "/";
    }
    return fen;
  }

  static validateFen(fen: string) {
    fen = this.getFenPlacement(fen);
    if (!/^(?:[pnbrqkPNBRQK1-8]+\/){7}[pnbrqkPNBRQK1-8]+$/.test(fen))
      return { status: false, error: "Invalid format or characters" };

    const ranks = fen.split("/");
    if (ranks.length !== 8)
      return { status: false, error: "Must contain exactly 8 ranks" };

    const isDigit = /^[1-8]$/;
    const isPiece = /^[pnbrqkPNBRQK]$/;

    for (const rank of ranks) {
      let count = 0;
      for (const ch of rank) {
        if (isDigit.test(ch)) count += Number(ch);
        else if (isPiece.test(ch)) count += 1;
        else return { status: false, error: `Invalid char '${ch}'` };
      }
      if (count !== 8)
        return { status: false, error: `Rank '${rank}' does not sum to 8` };
    }
    return { status: true };
  }

  static createBaseCtx(ctx: CanvasRenderingContext2D) {
    const cache = new Map<PropertyKey, any>();
    let currentPath: { x: number; y: number }[] = [];
    const recordedRegions: TDrawRegion[] = [];
    const actualRegions: TCanvasCoords[] = [];

    // ---- NOVO: expansão automática pelo shadow ----
    function expandForShadow(x: number, y: number, w: number, h: number) {
      const blur = ctx.shadowBlur || 0;
      const ox = ctx.shadowOffsetX || 0;
      const oy = ctx.shadowOffsetY || 0;

      const padX = Math.abs(ox) + blur;
      const padY = Math.abs(oy) + blur;

      return {
        x: x - padX,
        y: y - padY,
        w: w + padX * 2,
        h: h + padY * 2,
      };
    }

    // ---- MODIFICADO: utiliza expandForShadow() ----
    function recordRegion(
      type: string,
      x: number,
      y: number,
      w: number,
      h: number
    ) {
      if (!Number.isFinite(x) || !Number.isFinite(y) || w <= 0 || h <= 0)
        return;

      const s = expandForShadow(x, y, w, h);

      recordedRegions.push({
        x: s.x,
        y: s.y,
        w: s.w,
        h: s.h,
        type,
      });
    }

    function recordActualRegion(x: number, y: number, w: number, h: number) {
      if (!Number.isFinite(x) || !Number.isFinite(y) || w <= 0 || h <= 0)
        return;

      actualRegions.push({
        x,
        y,
        w,
        h,
      });
    }

    function sampleQuadratic(p0: any, p1: any, p2: any, step = 0.05) {
      const pts: { x: number; y: number }[] = [];
      for (let t = 0; t <= 1.001; t += step) {
        const x =
          (1 - t) * (1 - t) * p0.x + 2 * (1 - t) * t * p1.x + t * t * p2.x;
        const y =
          (1 - t) * (1 - t) * p0.y + 2 * (1 - t) * t * p1.y + t * t * p2.y;
        pts.push({ x, y });
      }
      return pts;
    }

    function sampleBezier(p0: any, p1: any, p2: any, p3: any, step = 0.05) {
      const pts: { x: number; y: number }[] = [];
      for (let t = 0; t <= 1.001; t += step) {
        const x =
          Math.pow(1 - t, 3) * p0.x +
          3 * Math.pow(1 - t, 2) * t * p1.x +
          3 * (1 - t) * Math.pow(t, 2) * p2.x +
          Math.pow(t, 3) * p3.x;
        const y =
          Math.pow(1 - t, 3) * p0.y +
          3 * Math.pow(1 - t, 2) * t * p1.y +
          3 * (1 - t) * Math.pow(t, 2) * p2.y +
          Math.pow(t, 3) * p3.y;
        pts.push({ x, y });
      }
      return pts;
    }

    function getFontSize(ctx: CanvasRenderingContext2D): number {
      const font = ctx.font;
      const match = font.match(/(\d+(?:\.\d+)?)px/);
      return match ? parseFloat(match[1]) : 16;
    }

    const baseCtx = new Proxy(ctx, {
      get(target, prop: string) {
        if (cache.has(prop)) return cache.get(prop);
        const value = (target as any)[prop];

        if (typeof value !== "function") {
          cache.set(prop, value);
          return value;
        }

        const wrapped = (...args: any[]) => {
          try {
            switch (prop) {
              case "beginPath":
                currentPath = [];
                break;

              case "moveTo":
              case "lineTo": {
                const [x, y] = args;
                if (Number.isFinite(x) && Number.isFinite(y))
                  currentPath.push({ x, y });
                break;
              }

              case "rect": {
                const [x, y, w, h] = args;
                recordRegion(prop, x, y, w, h);
                currentPath.push({ x, y }, { x: x + w, y: y + h });
                break;
              }

              case "arc": {
                const [x, y, r] = args;
                if (
                  Number.isFinite(x) &&
                  Number.isFinite(y) &&
                  Number.isFinite(r)
                ) {
                  recordRegion(prop, x - r, y - r, r * 2, r * 2);
                  currentPath.push(
                    { x: x - r, y: y - r },
                    { x: x + r, y: y + r }
                  );
                }
                break;
              }

              case "ellipse": {
                const [x, y, rx, ry] = args;
                if (Number.isFinite(x) && Number.isFinite(y) && rx && ry) {
                  recordRegion(prop, x - rx, y - ry, rx * 2, ry * 2);
                  currentPath.push(
                    { x: x - rx, y: y - ry },
                    { x: x + rx, y: y + ry }
                  );
                }
                break;
              }

              case "quadraticCurveTo": {
                const [cx, cy, x, y] = args;
                const last = currentPath[currentPath.length - 1];
                if (last && Number.isFinite(cx) && Number.isFinite(cy)) {
                  const pts = sampleQuadratic(last, { x: cx, y: cy }, { x, y });
                  currentPath.push(...pts);
                } else {
                  currentPath.push({ x, y });
                }
                break;
              }

              case "bezierCurveTo": {
                const [cx1, cy1, cx2, cy2, x, y] = args;
                const last = currentPath[currentPath.length - 1];
                if (last && [cx1, cy1, cx2, cy2, x, y].every(Number.isFinite)) {
                  const pts = sampleBezier(
                    last,
                    { x: cx1, y: cy1 },
                    { x: cx2, y: cy2 },
                    { x, y }
                  );
                  currentPath.push(...pts);
                } else {
                  currentPath.push({ x, y });
                }
                break;
              }

              case "fill":
              case "stroke": {
                const arg = args[0];
                if (arg instanceof Path2D) {
                  recordRegion(prop, 0, 0, ctx.canvas.width, ctx.canvas.height);
                } else if (currentPath.length) {
                  const xs = currentPath.map((p) => p.x);
                  const ys = currentPath.map((p) => p.y);
                  const minX = Math.min(...xs);
                  const minY = Math.min(...ys);
                  const maxX = Math.max(...xs);
                  const maxY = Math.max(...ys);
                  const pad = Math.max((ctx.lineWidth ?? 1) * 0.95, 1);

                  recordRegion(
                    prop,
                    minX - pad,
                    minY - pad,
                    maxX - minX + pad * 2,
                    maxY - minY + pad * 2
                  );
                  currentPath = [];
                }
                break;
              }

              case "fillRect":
              case "strokeRect": {
                const [x, y, w, h] = args;
                const pad = ctx.lineWidth ?? 2;
                recordRegion(prop, x - pad, y - pad, w + pad * 2, h + pad * 2);
                break;
              }

              case "fillText":
              case "strokeText": {
                const [text, x, y] = args;
                if (
                  typeof text !== "string" ||
                  !Number.isFinite(x) ||
                  !Number.isFinite(y)
                )
                  break;

                const fontSize = getFontSize(ctx);
                const metrics = ctx.measureText(text);
                const ascent =
                  metrics.actualBoundingBoxAscent || fontSize * 0.8;
                const descent =
                  metrics.actualBoundingBoxDescent || fontSize * 0.2;
                const width = metrics.width || text.length * fontSize * 0.5;

                const padTop = fontSize * 0.35;
                const padBottom = fontSize * 0.15;
                const padSides = fontSize * 0.2;

                let leftX = x;
                let topY = y - ascent;

                switch (ctx.textAlign) {
                  case "center":
                    leftX = x - width / 2;
                    break;
                  case "right":
                  case "end":
                    leftX = x - width;
                    break;
                }

                switch (ctx.textBaseline) {
                  case "top":
                    topY = y;
                    break;
                  case "middle":
                    topY = y - ascent * 0.6;
                    break;
                  case "bottom":
                    topY = y - ascent - descent;
                    break;
                  case "alphabetic":
                  default:
                    topY = y - ascent;
                }

                const rectX = leftX - padSides;
                const rectY = topY - padTop;
                const rectW = width + padSides * 2;
                const rectH = ascent + descent + padTop + padBottom;

                recordRegion(prop, rectX, rectY, rectW, rectH);
                recordActualRegion(leftX, topY, width, ascent + descent);
                break;
              }

              case "drawImage": {
                let img: CanvasImageSource | null = null;
                let dx = 0,
                  dy = 0,
                  dw = 0,
                  dh = 0;

                if (args.length === 3) {
                  [img, dx, dy] = args;
                  dw = (img as any)?.width ?? 32;
                  dh = (img as any)?.height ?? 32;
                } else if (args.length === 5) {
                  [img, dx, dy, dw, dh] = args;
                } else if (args.length === 9) {
                  [, , , , , dx, dy, dw, dh] = args;
                  img = args[0];
                }

                if (img instanceof HTMLVideoElement) {
                  console.warn(
                    "⚠️ [SafeCtx] drawImage with video is blocked for safety reasons."
                  );
                  return;
                }

                const pad = 0; //Math.max((ctx.lineWidth ?? 1) * 0.75, 1);

                recordRegion(
                  "drawImage",
                  dx - pad,
                  dy - pad,
                  dw + pad * 2,
                  dh + pad * 2
                );

                recordActualRegion(dx, dy, dw, dh);
                break;
              }
            }
          } catch (err) {
            console.warn(`[SafeCtx:${prop}]`, err);
          }

          return value.apply(target, args);
        };

        const bound = wrapped.bind(target);
        cache.set(prop, bound);
        return bound;
      },

      set(target, prop, value) {
        (target as any)[prop] = value;
        return true;
      },
    });

    (baseCtx as any).__drawRegions = recordedRegions;
    (baseCtx as any).__currentPath = currentPath;
    (baseCtx as any).__clearRegions = () => {
      recordedRegions.length = 0;
      actualRegions.length = 0;
    };
    (baseCtx as any).__actualRegions = actualRegions;

    return baseCtx as CanvasRenderingContext2D & {
      __drawRegions: TDrawRegion[];
      __clearRegions: () => void;
      __actualRegions: TCanvasCoords[];
    };
  }

  static createSafeCtx(ctx: CanvasRenderingContext2D) {
    const forbiddenMethods = new Set([
      "clearRect",
      "reset",
      "resetTransform",
      "restore",
      "save",
      "scale",
      "rotate",
      "translate",
      "transform",
      "setTransform",
      "clip",
      "arcTo",
    ]);

    const forbiddenProps = new Set([
      "canvas",
      "filter",
      "globalAlpha",
      "globalCompositeOperation",
    ]);

    const cache = new Map<PropertyKey, any>();

    const safeCtx = new Proxy(ctx, {
      get(target, prop: string, receiver) {
        if (cache.has(prop)) return cache.get(prop);

        if (forbiddenMethods.has(prop)) {
          const blocked = () =>
            console.warn(`⚠️ [SafeCtx] Access to ${prop}() is restricted.`);
          cache.set(prop, blocked);
          return blocked;
        }

        const value = (target as any)[prop];
        cache.set(prop, value);
        return value;
      },

      set(target, prop, value) {
        if (forbiddenProps.has(prop as string)) {
          console.warn(
            `⚠️ [SafeCtx] Modification to ${String(prop)} is restricted.`
          );
          return false;
        }
        (target as any)[prop] = value;
        return true;
      },
    });

    return safeCtx as TSafeCtx;
  }
}

export default Utils;
