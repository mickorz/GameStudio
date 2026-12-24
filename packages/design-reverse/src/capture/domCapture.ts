// 浏览器内 DOM 采集脚本（字符串导出，由宿主在目标页面 evaluate 执行）。
// 采集内容：可见元素的 rect + computedStyle + 直接文本 + 层级；canvas/img 同源像素快照。
// 设计基准视口由宿主控制（建议 390×844 portrait），坐标即逻辑像素。

export const DOM_CAPTURE_SCRIPT = String.raw`
() => {
  const SKIP = new Set(['SCRIPT','STYLE','LINK','META','NOSCRIPT','BR','HEAD','TITLE','TEMPLATE']);
  function snapshotSpecial(el) {
    try {
      if (el.tagName === 'CANVAS' && el.width > 0 && el.height > 0) return el.toDataURL('image/png');
      if (el.tagName === 'IMG' && el.complete && el.naturalWidth > 0) {
        const c = document.createElement('canvas');
        c.width = Math.min(el.naturalWidth, 2048); c.height = Math.min(el.naturalHeight, 2048);
        c.getContext('2d').drawImage(el, 0, 0, c.width, c.height);
        return c.toDataURL('image/png');
      }
    } catch (e) { /* 跨源或污染画布：跳过像素快照 */ }
    return undefined;
  }
  function walkN(el) {
    if (SKIP.has(el.tagName)) return null;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    const png = snapshotSpecial(el);
    const directText = [...el.childNodes]
      .filter((n) => n.nodeType === 3)
      .map((n) => (n.textContent || '').trim())
      .join(' ')
      .slice(0, 200);
    const node = {
      tag: el.tagName.toLowerCase(),
      id: el.id || undefined,
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      bg: cs.backgroundColor !== 'rgba(0, 0, 0, 0)' ? cs.backgroundColor : undefined,
      bgImage: cs.backgroundImage !== 'none' ? cs.backgroundImage.slice(0, 300) : undefined,
      radius: cs.borderRadius !== '0px' ? cs.borderRadius : undefined,
      border: cs.borderStyle !== 'none' && parseFloat(cs.borderWidth) > 0
        ? { style: cs.borderStyle, width: cs.borderWidth, color: cs.borderColor } : undefined,
      text: directText || undefined,
      color: cs.color,
      font: { size: cs.fontSize, weight: cs.fontWeight, family: cs.fontFamily.slice(0, 60) },
      opacity: Math.round(parseFloat(cs.opacity) * 100) / 100,
      canvasPng: el.tagName === 'CANVAS' ? png : undefined,
      imgPng: el.tagName === 'IMG' ? png : undefined,
      children: [],
    };
    for (const c of el.children) {
      const childNode = walkN(c);
      if (childNode) node.children.push(childNode);
    }
    return node;
  }
  const root = walkN(document.body);
  return { viewport: { w: window.innerWidth, h: window.innerHeight }, title: document.title, nodes: root ? [root] : [] };
}
`;
