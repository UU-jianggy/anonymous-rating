import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Building2, RefreshCw, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

export default function Departments() {
  const { data: depts, isLoading, refetch } = trpc.department.list.useQuery();
  const { data: syncLogs, isLoading: logsLoading, refetch: refetchLogs } = trpc.orgSync.logs.useQuery({});
  const syncMutation = trpc.orgSync.sync.useMutation({
    onSuccess: () => {
      toast.success("同步完成");
      refetch();
      refetchLogs();
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">组织架构</h1>
            <p className="text-sm text-muted-foreground mt-1">管理部门信息与组织同步</p>
          </div>
          <Button
            onClick={() => syncMutation.mutate({ syncType: "full" })}
            disabled={syncMutation.isPending}
            size="sm"
          >
            {syncMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            同步组织架构
          </Button>
        </div>

        <Tabs defaultValue="departments">
          <TabsList>
            <TabsTrigger value="departments">部门列表</TabsTrigger>
            <TabsTrigger value="sync-logs">同步日志</TabsTrigger>
          </TabsList>

          <TabsContent value="departments" className="mt-4">
            <Card className="border-border/50 shadow-sm">
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-16">ID</TableHead>
                      <TableHead>部门名称</TableHead>
                      <TableHead>钉钉部门ID</TableHead>
                      <TableHead>部门路径</TableHead>
                      <TableHead className="w-20">状态</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      Array.from({ length: 4 }).map((_, i) => (
                        <TableRow key={i}>
                          {Array.from({ length: 5 }).map((_, j) => (
                            <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                          ))}
                        </TableRow>
                      ))
                    ) : depts && depts.length > 0 ? (
                      depts.map((dept) => (
                        <TableRow key={dept.id}>
                          <TableCell className="font-mono text-xs">{dept.id}</TableCell>
                          <TableCell className="font-medium">{dept.name}</TableCell>
                          <TableCell className="text-muted-foreground text-sm">{dept.dingtalkDeptId}</TableCell>
                          <TableCell className="text-muted-foreground text-sm">{dept.deptPath || "-"}</TableCell>
                          <TableCell>
                            <Badge variant={dept.isActive ? "default" : "secondary"}>
                              {dept.isActive ? "有效" : "停用"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                          暂无部门数据，请先同步组织架构
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="sync-logs" className="mt-4">
            <Card className="border-border/50 shadow-sm">
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>同步类型</TableHead>
                      <TableHead>状态</TableHead>
                      <TableHead>总数</TableHead>
                      <TableHead>成功</TableHead>
                      <TableHead>失败</TableHead>
                      <TableHead>消息</TableHead>
                      <TableHead>时间</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logsLoading ? (
                      Array.from({ length: 3 }).map((_, i) => (
                        <TableRow key={i}>
                          {Array.from({ length: 7 }).map((_, j) => (
                            <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                          ))}
                        </TableRow>
                      ))
                    ) : syncLogs?.items && syncLogs.items.length > 0 ? (
                      syncLogs.items.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell>{log.syncType}</TableCell>
                          <TableCell>
                            <Badge variant={log.status === "success" ? "default" : "destructive"}>
                              {log.status === "success" ? "成功" : "失败"}
                            </Badge>
                          </TableCell>
                          <TableCell>{log.totalCount}</TableCell>
                          <TableCell className="text-emerald-600">{log.successCount}</TableCell>
                          <TableCell className="text-destructive">{log.failedCount}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">{log.message || "-"}</TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {new Date(log.createdAt).toLocaleString("zh-CN")}
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                          暂无同步记录
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
