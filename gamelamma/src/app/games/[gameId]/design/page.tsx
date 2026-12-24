// T02 正式版：独立设计工作台路由（完整页面导航入口，非客户端路由跳转）
import { DesignCanvas } from "@gamestudio/game-design-canvas";

export const metadata = {
  title: "设计工作台",
};

export default async function DesignPage({
  params,
  searchParams,
}: {
  params: Promise<{ gameId: string }>;
  searchParams: Promise<{ doc?: string; screen?: string }>;}) {
  const { gameId } = await params;
  const { doc, screen } = await searchParams;
  return <DesignCanvas gameId={gameId} docUrl={doc} screenId={screen} />;
}
