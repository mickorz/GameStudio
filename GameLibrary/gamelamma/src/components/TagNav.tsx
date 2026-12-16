// flow 标签导航（清单 B3：横向 tab，锚点/筛选驱动）
export interface Tag {
  id: string;
  label: string;
  count?: number;
}

export default function TagNav({
  tags,
  activeId,
  hrefFor, // 生成每个 tag 的跳转地址（筛选参数或锚点）
}: {
  tags: Tag[];
  activeId?: string;
  hrefFor: (tag: Tag) => string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {tags.map((tag) => {
        const active = tag.id === activeId;
        return (
          <a
            key={tag.id}
            href={hrefFor(tag)}
            className={`rounded-full border px-3 py-1 text-xs transition-colors ${
              active
                ? "border-brand bg-brand text-brand-ink"
                : "border-divider bg-ink-soft text-label-secondary hover:border-brand/40 hover:text-label-primary"
            }`}
          >
            {tag.label}
            {tag.count != null && <span className="ml-1 opacity-70">{tag.count}</span>}
          </a>
        );
      })}
    </div>
  );
}
