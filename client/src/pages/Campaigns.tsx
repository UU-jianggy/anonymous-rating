import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Plus, Eye, Loader2 } from "lucide-react";
import { useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";

const statusMap: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  draft: { label: "草稿", variant: "secondary" },
  frozen: { label: "已冻结", variant: "outline" },
  active: { label: "进行中", variant: "default" },
  closed: { label: "已关闭", variant: "destructive" },
};

export default function Campaigns() {
  const { data: campaigns, isLoading, refetch } = trpc.campaign.list.useQuery();
  const [, setLocation] = useLocation();
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    monthKey: new Date().toISOString().slice(0, 7),
    name: "",
    startAt: "",
    endAt: "",
    minVisibleSubmitCount: "5",
  });

  const createMutation = trpc.campaign.create.useMutation({
    onSuccess: (data) => {
      toast.success("活动创建成功");
      setShowCreate(false);
      refetch();
      if (data.id) setLocation(`/admin/campaigns/${data.id}`);
    },
    onError: (err) => toast.error(err.message),
  });

  const handleCreate = () => {
    if (!form.name.trim()) { toast.error("请输入活动名称"); return; }
    if (!form.startAt || !form.endAt) { toast.error("请设置起止时间"); return; }
    createMutation.mutate({
      monthKey: form.monthKey,
      name: form.name,
      startAt: new Date(form.startAt).toISOString(),
      endAt: new Date(form.endAt).toISOString(),
      minVisibleSubmitCount: Number(form.minVisibleSubmitCount) || 5,
    });
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">活动管理</h1>
            <p className="text-sm text-muted-foreground mt-1">创建和管理月度评分活动</p>
          </div>
          <Button onClick={() => setShowCreate(true)} size="sm">
            <Plus className="mr-2 h-4 w-4" />
            创建活动
          </Button>
        </div>

        <Card className="border-border/50 shadow-sm">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-16">ID</TableHead>
                  <TableHead>活动名称</TableHead>
                  <TableHead>月份</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>开始时间</TableHead>
                  <TableHead>结束时间</TableHead>
                  <TableHead className="w-24 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 7 }).map((_, j) => (
                        <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : campaigns && campaigns.length > 0 ? (
                  campaigns.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-mono text-xs">{c.id}</TableCell>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell className="text-sm">{c.monthKey}</TableCell>
                      <TableCell>
                        <Badge variant={statusMap[c.status]?.variant || "secondary"}>
                          {statusMap[c.status]?.label || c.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(c.startAt).toLocaleString("zh-CN")}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {new Date(c.endAt).toLocaleString("zh-CN")}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setLocation(`/admin/campaigns/${c.id}`)}>
                          <Eye className="mr-1 h-3 w-3" />详情
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      暂无活动，请点击"创建活动"
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Create Campaign Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>创建月度评分活动</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>月份</Label>
                <Input type="month" value={form.monthKey} onChange={(e) => setForm(p => ({ ...p, monthKey: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>最小可见提交数</Label>
                <Input type="number" value={form.minVisibleSubmitCount} onChange={(e) => setForm(p => ({ ...p, minVisibleSubmitCount: e.target.value }))} min={1} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>活动名称</Label>
              <Input value={form.name} onChange={(e) => setForm(p => ({ ...p, name: e.target.value }))} placeholder="例：2026年4月月度互评" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>开始时间</Label>
                <Input type="datetime-local" value={form.startAt} onChange={(e) => setForm(p => ({ ...p, startAt: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>结束时间</Label>
                <Input type="datetime-local" value={form.endAt} onChange={(e) => setForm(p => ({ ...p, endAt: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>取消</Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              创建
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
