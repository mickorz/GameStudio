// T02 POC：独立设计工作台路由（完整页面导航入口，非客户端路由跳转）
import DesignCanvasPoc from '@/components/DesignCanvasPoc';

export const metadata = {
  title: '设计工作台',
};

export default async function DesignPage({
  params,
  searchParams,
}: {
  params: Promise<{ gameId: string }>;
  searchParams: Promise<{ doc?: string }>;
}) {
  const { gameId } = await params;
  const { doc } = await searchParams;
  return <DesignCanvasPoc docUrl={doc} />;
}
