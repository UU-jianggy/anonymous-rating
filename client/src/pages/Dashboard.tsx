import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2, Users, UsersRound, CalendarDays, Activity, TrendingUp } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Dashboard() {
  const { data: stats, isLoading } = trpc.dashboard.stats.useQuery();

  const statCards = [
    { label: "部门总数", value: stats?.departmentCount ?? 0, icon: Building2, color: "text-blue-500", bg: "bg-blue-500/10" },
    { label: "在职员工", value: stats?.employeeCount ?? 0, icon: Users, color: "text-emerald-500", bg: "bg-emerald-500/10" },
    { label: "活跃小组", value: stats?.groupCount ?? 0, icon: UsersRound, color: "text-violet-500", bg: "bg-violet-500/10" },
    { label: "活动总数", value: stats?.campaignCount ?? 0, icon: CalendarDays, color: "text-amber-500", bg: "bg-amber-500/10" },
  ];

  const statusMap: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    draft: { label: "草稿", variant: "secondary" },
    active: { label: "进行中", variant: "default" },
    closed: { label: "已关闭", variant: "outline" },
    archived: { label: "已归档", variant: "destructive" },
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">仪表盘</h1>
          <p className="text-sm text-muted-foreground mt-1">系统运行概览</p>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((stat) => (
            <Card key={stat.label} className="border-border/50 shadow-sm hover:shadow-md transition-shadow">
              <CardContent className="p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{stat.label}</p>
                    {isLoading ? (
                      <Skeleton className="h-8 w-16 mt-1" />
                    ) : (
                      <p className="text-2xl font-bold mt-1">{stat.value}</p>
                    )}
                  </div>
                  <div className={`h-11 w-11 rounded-xl ${stat.bg} flex items-center justify-center`}>
                    <stat.icon className={`h-5 w-5 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Active Campaign */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="border-border/50 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-medium flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" />
                当前活动
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-5 w-48" />
                  <Skeleton className="h-4 w-32" />
                </div>
              ) : stats?.activeCampaign ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{stats.activeCampaign.name}</span>
                    <Badge variant={statusMap[stats.activeCampaign.status]?.variant || "secondary"}>
                      {statusMap[stats.activeCampaign.status]?.label || stats.activeCampaign.status}
                    </Badge>
                  </div>
                  <div className="text-sm text-muted-foreground space-y-1">
                    <p>月份: {stats.activeCampaign.monthKey}</p>
                    <p>开始: {new Date(stats.activeCampaign.startAt).toLocaleString("zh-CN")}</p>
                    <p>结束: {new Date(stats.activeCampaign.endAt).toLocaleString("zh-CN")}</p>
                  </div>
                </div>
              ) : (
                <div className="text-sm text-muted-foreground py-4 text-center">
                  暂无进行中的活动
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-border/50 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-medium flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" />
                快速操作
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "同步组织架构", href: "/admin/departments" },
                  { label: "创建评分活动", href: "/admin/campaigns" },
                  { label: "查看结果报表", href: "/admin/reports" },
                  { label: "审计日志", href: "/admin/audit-logs" },
                ].map((action) => (
                  <a
                    key={action.label}
                    href={action.href}
                    className="block p-3 rounded-lg border border-border/50 hover:bg-accent hover:border-primary/20 transition-all text-sm font-medium text-center"
                  >
                    {action.label}
                  </a>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
