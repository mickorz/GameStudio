// 详情页指标卡（对齐 appllama 详情页指标卡版式，清单 B2）
export default function StatCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="rounded-lg border border-divider bg-ink-soft px-3 py-2.5">
      <div className="text-[11px] uppercase tracking-wide text-label-tertiary">{label}</div>
      <div className="mt-1 text-lg font-semibold leading-tight text-label-primary">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-label-tertiary">{sub}</div>}
    </div>
  );
}
