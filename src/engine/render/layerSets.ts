import { TCanvasLayer } from "../../types/draw";

type TLayerSet = Readonly<Record<TCanvasLayer, boolean>>;

/** Every canvas layer, including the static board. */
export const ALL_LAYERS: TLayerSet = Object.freeze({
  board: true,
  staticPieces: true,
  overlay: true,
  underlay: true,
  dynamicPieces: true,
});

/** Every layer that changes when pieces move (all but the static board). */
export const PIECE_LAYERS: TLayerSet = Object.freeze({
  board: false,
  staticPieces: true,
  overlay: true,
  underlay: true,
  dynamicPieces: true,
});
