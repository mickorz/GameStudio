// T02 POC：独立设计工作台路由（完整页面导航入口，非客户端路由跳转）
import DesignCanvasPoc from '@/components/DesignCanvasPoc';

export const metadata = {
  title: '设计工作台',
};

export default async function DesignPage({ params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  return <DesignCanvasPoc docUrl="/op-canvas/op-demo.op" />;
}
