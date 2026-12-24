// 转换器注册表：多引擎扩展位。新引擎（godot-scene / unity-prefab / cocos-json ...）
// 实现 DesignConverter 接口后 registerConverter 即可被 convertToOp 自动选用。
import type { DesignConverter, OpDoc } from "./types.ts";
import { convertCapturedDom } from "./converters/dom.ts";

const registry = new Map<string, DesignConverter>();

registry.set("dom", {
  id: "dom",
  name: "DOM/CSS 反推（HTML5 游戏 HUD 与界面）",
  detect: (input) => {
    const i = input as { nodes?: unknown; viewport?: unknown };
    return !!i && typeof i === "object" && Array.isArray(i.nodes) && !!i.viewport;
  },
  convert: (input, options) => convertCapturedDom(input as never, options),
});

export function registerConverter<T>(converter: DesignConverter<T>): void {
  registry.set(converter.id, converter as DesignConverter);
}

export function listConverters(): { id: string; name: string }[] {
  return [...registry.values()].map((c) => ({ id: c.id, name: c.name }));
}

/** 自动识别源类型并转换；无可识别转换器时抛错。 */
export function convertToOp(input: unknown, options?: Partial<import("./types.ts").ConvertOptions>): OpDoc {
  for (const c of registry.values()) {
    try {
      if (c.detect(input)) return c.convert(input, options);
    } catch {
      // detect 异常视为不匹配，尝试下一个
    }
  }
  throw new Error(`没有可识别的转换器（已注册: ${[...registry.keys()].join(", ")}）`);
}
