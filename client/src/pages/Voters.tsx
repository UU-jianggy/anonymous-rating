import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowLeft, RotateCcw, Ban, ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { useState, useMemo } from "react";
import { useLocation, useRoute } from "wouter";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

const statusLabels: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  unused: { label: "未使用", variant: "secondary" },
  claimed: { label: "已领取", variant: "outline" },
  used: { label: "已使用", variant: "default" },
  expired: { label: "已作废", variant: "destructive" },
};

export default function Voters() {
  const [, params] = useRoute("/admin/voters/:campaignId");
  const campaignId = Number(params?.campaignId);
  const [, setLocation] = useLocation();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);
  const [newToken, setNewToken] = useState<string | null>(null);
  const pageSize = 15;

  const { data: campaigns } = trpc.campaign.list.useQuery();
  const [selectedCampaign, setSelectedCampaign] = useState<string>(campaignId > 0 ? String(campaignId) : "");

  const effectiveCampaignId = selectedCampaign ? Number(selectedCampaign) : campaignId;

  const queryInput = useMemo(() => ({
    campaignId: effectiveCampaignId,
    status: statusFilter !== "all" ? statusFilter : undefined,
    page,
    pageSize,
  }), [effectiveCampaignId, statusFilter, page]);

  const { data, isLoading, refetch } = trpc.voter.list.useQuery(queryInput, { enabled: effectiveCampaignId > 0 });

  const resetMutation = trpc.voter.resetToken.useMutation({
    onSuccess: (data) => {
      toast.success("令牌已重置");
      setNewToken(data.newEntryToken);
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const expireMutation = trpc.voter.expireToken.useMutation({
    onSuccess: () => { toast.success("令牌已作废"); refetch(); },
    onError: (err) => toast.error(err.message),
  });

  const totalPages = Math.ceil((data?.total ?? 0) / pageSize);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setLocation("/admin/campaigns")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">令牌管理</h1>
            <p className="text-sm text-muted-foreground mt-1">查看和管理参评资格令牌</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Select value={selectedCampaign} onValueChange={(v) => { setSelectedCampaign(v); setPage(1); }}>
            <SelectTrigger className="w-[240px] h-9">
              <SelectValue placeholder="选择活动" />
            </SelectTrigger>
            <SelectContent>
              {campaigns?.map((c) => (
                <SelectItem key={c.id} value={String(c.id)}>{c.name} ({c.monthKey})</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
            <SelectTrigger className="w-[160px] h-9">
              <SelectValue placeholder="全部状态" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部状态</SelectItem>
              <SelectItem value="unused">未使用</SelectItem>
              <SelectItem value="claimed">已领取</SelectItem>
              <SelectItem value="used">已使用</SelectItem>
              <SelectItem value="expired">已作废</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {effectiveCampaignId > 0 ? (
          <Card className="border-border/50 shadow-sm">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-16">ID</TableHead>
                    <TableHead>员工ID</TableHead>
                    <TableHead>小组ID</TableHead>
                    <TableHead>状态</TableHead>
                    <TableHead>领取时间</TableHead>
                    <TableHead>使用时间</TableHead>
                    <TableHead className="w-40 text-right">操作</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        {Array.from({ length: 7 }).map((_, j) => (
                          <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                        ))}
                      </TableRow>
                    ))
                  ) : data?.items && data.items.length > 0 ? (
                    data.items.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell className="font-mono text-xs">{v.id}</TableCell>
                        <TableCell className="text-sm">{v.employeeId}</TableCell>
                        <TableCell className="text-sm">{v.groupId}</TableCell>
                        <TableCell>
                          <Badge variant={statusLabels[v.status]?.variant || "secondary"}>
                            {statusLabels[v.status]?.label || v.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {v.claimedAt ? new Date(v.claimedAt).toLocaleString("zh-CN") : "-"}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {v.usedAt ? new Date(v.usedAt).toLocaleString("zh-CN") : "-"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex gap-1 justify-end">
                            {v.status !== "used" && (
                              <>
                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button variant="ghost" size="sm" className="h-7 text-xs">
                                      <RotateCcw className="mr-1 h-3 w-3" />重置
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>重置令牌</AlertDialogTitle>
                                      <AlertDialogDescription>将为该参评人生成新的入口令牌，旧令牌失效。</AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>取消</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => resetMutation.mutate({ id: v.id })}>确认重置</AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>

                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive hover:text-destructive">
                                      <Ban className="mr-1 h-3 w-3" />作废
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>作废令牌</AlertDialogTitle>
                                      <AlertDialogDescription>作废后该参评人将无法使用此令牌进入评分。</AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>取消</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => expireMutation.mutate({ id: v.id })}>确认作废</AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                        暂无令牌数据，请先在活动中生成参评资格
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-border/50 shadow-sm">
            <CardContent className="py-12 text-center text-muted-foreground">
              请先选择一个活动
            </CardContent>
          </Card>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted-foreground">共 {data?.total ?? 0} 条，第 {page}/{totalPages} 页</p>
            <div className="flex gap-1">
              <Button variant="outline" size="icon" className="h-8 w-8" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" className="h-8 w-8" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* New Token Dialog */}
      <Dialog open={!!newToken} onOpenChange={() => setNewToken(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>新令牌已生成</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">请复制以下令牌并发送给对应的参评人员：</p>
            <div className="flex items-center gap-2">
              <code className="flex-1 p-3 bg-muted rounded-lg text-sm font-mono break-all">{newToken}</code>
              <Button variant="outline" size="icon" onClick={() => { navigator.clipboard.writeText(newToken!); toast.success("已复制"); }}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-destructive">注意：此令牌仅显示一次，请妥善保管。</p>
          </div>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
