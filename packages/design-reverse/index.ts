export { convertToOp, registerConverter, listConverters } from "./src/registry.ts";
export { convertCapturedDom, parseCssColor, parseLinearGradient } from "./src/converters/dom.ts";
export { DOM_CAPTURE_SCRIPT } from "./src/capture/domCapture.ts";
export type {
  CapturedNode,
  CapturedDom,
  ConvertOptions,
  OpDoc,
  OpNode,
  DesignConverter,
} from "./src/types.ts";
