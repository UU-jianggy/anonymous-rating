import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Snowflake, KeyRound, Play, Square, ArrowLeft, Loader2, Users, BarChart3 } from "lucide-react";
import { useLocation, useRoute } from "wouter";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

const statusMap: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "草稿", variant: "secondary" },
  frozen: { label: "已冻结", variant: "outline" },
  active: { label: "进行中", variant: "default" },
  closed: { label: "已关闭", variant: "destructive" },
};

export default function CampaignDetail() {
  const [, params] = useRoute("/admin/campaigns/:id");
  const id = Number(params?.id);
  const [, setLocation] = useLocation();
  const { data: campaign, isLoading, refetch } = trpc.campaign.get.useQuery({ id }, { enabled: !!id });
  const { data: progress } = trpc.campaign.progress.useQuery({ id }, { enabled: !!id });

  const freezeMutation = trpc.campaign.freezeMembers.useMutation({
    onSuccess: (data) => { toast.success(`冻结完成：${data.groupCount} 个小组，${data.memberCount} 名成员`); refetch(); },
    onError: (err) => toast.error(err.message),
  });

  const generateMutation = trpc.campaign.generateVoters.useMutation({
    onSuccess: (data) => { toast.success(`已生成 ${data.generatedCount} 个参评资格`); refetch(); },
    onError: (err) => toast.error(err.message),
  });

  const statusMutation = trpc.campaign.updateStatus.useMutation({
    onSuccess: () => { toast.success("状态更新成功"); refetch(); },
    onError: (err) => toast.error(err.message),
  });

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-48 w-full" />
        </div>
      </DashboardLayout>
    );
  }

  if (!campaign) {
    return (
      <DashboardLayout>
        <div className="text-center py-12 text-muted-foreground">活动不存在</div>
      </DashboardLayout>
    );
  }

  const status = statusMap[campaign.status] || { label: campaign.status, variant: "secondary" as const };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setLocation("/admin/campaigns")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold tracking-tight">{campaign.name}</h1>
              <Badge variant={status.variant}>{status.label}</Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-1">月份: {campaign.monthKey}</p>
          </div>
        </div>

        {/* Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="border-border/50 shadow-sm">
            <CardContent className="p-5">
              <p className="text-sm text-muted-foreground">开始时间</p>
              <p className="text-sm font-medium mt-1">{new Date(campaign.startAt).toLocaleString("zh-CN")}</p>
            </CardContent>
          </Card>
          <Card className="border-border/50 shadow-sm">
            <CardContent className="p-5">
              <p className="text-sm text-muted-foreground">结束时间</p>
              <p className="text-sm font-medium mt-1">{new Date(campaign.endAt).toLocaleString("zh-CN")}</p>
            </CardContent>
          </Card>
          <Card className="border-border/50 shadow-sm">
            <CardContent className="p-5">
              <p className="text-sm text-muted-foreground">最小可见提交数</p>
              <p className="text-sm font-medium mt-1">{campaign.minVisibleSubmitCount}</p>
            </CardContent>
          </Card>
        </div>

        {/* Progress */}
        {progress && (
          <Card className="border-border/50 shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base font-medium flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" />
                提交进度
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4 mb-4">
                <div className="text-2xl font-bold">{progress.submittedRate}%</div>
                <div className="text-sm text-muted-foreground">
                  {progress.submittedCount} / {progress.totalVoters} 人已提交
                </div>
              </div>
              <div className="w-full bg-muted rounded-full h-2 mb-4">
                <div className="bg-primary h-2 rounded-full transition-all" style={{ width: `${progress.submittedRate}%` }} />
              </div>
              {progress.groupProgress && progress.groupProgress.length > 0 && (
                <div className="space-y-2">
                  {progress.groupProgress.map((g: any) => (
                    <div key={g.groupId} className="flex items-center justify-between text-sm">
                      <span>{g.groupName}</span>
                      <span className="text-muted-foreground">{g.submittedCount}/{g.totalVoters}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-medium">操作面板</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-3">
              {campaign.status === "draft" && (
                <>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" size="sm" disabled={freezeMutation.isPending}>
                        {freezeMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Snowflake className="mr-2 h-4 w-4" />}
                        冻结成员快照
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>冻结成员快照</AlertDialogTitle>
                        <AlertDialogDescription>将当前所有小组的成员名单冻结为本次活动的参评快照。冻结后，后续的人员变动不会影响本次活动。</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>取消</AlertDialogCancel>
                        <AlertDialogAction onClick={() => freezeMutation.mutate({ id })}>确认冻结</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>

                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="outline" size="sm" disabled={generateMutation.isPending}>
                        {generateMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <KeyRound className="mr-2 h-4 w-4" />}
                        生成参评资格
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>生成参评资格</AlertDialogTitle>
                        <AlertDialogDescription>为冻结快照中的每位成员生成唯一的匿名入口令牌。请确保已先冻结成员快照。</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>取消</AlertDialogCancel>
                        <AlertDialogAction onClick={() => generateMutation.mutate({ id })}>确认生成</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>

                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm">
                        <Play className="mr-2 h-4 w-4" />
                        开启活动
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>开启活动</AlertDialogTitle>
                        <AlertDialogDescription>确认开启后，参评人员可通过令牌进入匿名评分页面。请确保已完成冻结快照和生成资格。</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>取消</AlertDialogCancel>
                        <AlertDialogAction onClick={() => statusMutation.mutate({ id, status: "active" })}>确认开启</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </>
              )}

              {campaign.status === "active" && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" size="sm">
                      <Square className="mr-2 h-4 w-4" />
                      关闭活动
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>关闭活动</AlertDialogTitle>
                      <AlertDialogDescription>关闭后，参评人员将无法继续提交评分。此操作不可撤销。</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>取消</AlertDialogCancel>
                      <AlertDialogAction onClick={() => statusMutation.mutate({ id, status: "closed" })}>确认关闭</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}

              <Button variant="outline" size="sm" onClick={() => setLocation(`/admin/voters/${id}`)}>
                <Users className="mr-2 h-4 w-4" />
                查看令牌
              </Button>

              <Button variant="outline" size="sm" onClick={() => setLocation("/admin/reports")}>
                <BarChart3 className="mr-2 h-4 w-4" />
                查看报表
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
