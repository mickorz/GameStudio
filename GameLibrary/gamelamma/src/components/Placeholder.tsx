// P2 全局聚合页占位（T12 实现）：保持导航可点，避免 404
export default function Placeholder({ title }: { title: string }) {
  return (
    <div className="container-page py-20 text-center">
      <h1 className="text-xl font-semibold text-label-primary">{title}</h1>
      <p className="mt-2 text-sm text-label-tertiary">建设中，随 P2 阶段（T12）上线</p>
    </div>
  );
}
