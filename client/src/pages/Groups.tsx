import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Users, Pencil, Loader2, Settings } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";

export default function Groups() {
  const { data: groupList, isLoading, refetch } = trpc.group.list.useQuery();
  const { data: depts } = trpc.department.list.useQuery();
  const { data: allEmployees } = trpc.employee.list.useQuery({ pageSize: 200 });
  const [showCreate, setShowCreate] = useState(false);
  const [showEdit, setShowEdit] = useState<any | null>(null);
  const [showMembers, setShowMembers] = useState<number | null>(null);
  const [showAssign, setShowAssign] = useState<number | null>(null);
  const [newGroup, setNewGroup] = useState({ name: "", departmentId: "", remark: "" });
  const [editGroup, setEditGroup] = useState({ name: "", departmentId: "", remark: "" });
  const [selectedMembers, setSelectedMembers] = useState<number[]>([]);

  const { data: members } = trpc.group.members.useQuery(
    { groupId: showMembers ?? 0 },
    { enabled: !!showMembers }
  );

  const createMutation = trpc.group.create.useMutation({
    onSuccess: () => {
      toast.success("小组创建成功");
      setShowCreate(false);
      setNewGroup({ name: "", departmentId: "", remark: "" });
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = trpc.group.update.useMutation({
    onSuccess: () => {
      toast.success("小组更新成功");
      setShowEdit(null);
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const assignMutation = trpc.group.assignMembers.useMutation({
    onSuccess: () => {
      toast.success("成员分配成功");
      setShowAssign(null);
      refetch();
    },
    onError: (err) => toast.error(err.message),
  });

  const handleCreate = () => {
    if (!newGroup.name.trim()) {
      toast.error("请输入小组名称");
      return;
    }
    createMutation.mutate({
      name: newGroup.name,
      departmentId: newGroup.departmentId ? Number(newGroup.departmentId) : undefined,
      remark: newGroup.remark || undefined,
    });
  };

  const handleEdit = () => {
    if (!showEdit) return;
    if (!editGroup.name.trim()) {
      toast.error("请输入小组名称");
      return;
    }
    updateMutation.mutate({
      id: showEdit.id,
      name: editGroup.name,
      departmentId: editGroup.departmentId ? Number(editGroup.departmentId) : undefined,
      remark: editGroup.remark || undefined,
    });
  };

  const openEdit = (g: any) => {
    setShowEdit(g);
    setEditGroup({
      name: g.name,
      departmentId: g.departmentId ? String(g.departmentId) : "",
      remark: g.remark || "",
    });
  };

  const handleAssign = () => {
    if (showAssign) {
      assignMutation.mutate({ groupId: showAssign, employeeIds: selectedMembers });
    }
  };

  const openAssign = (groupId: number) => {
    setShowAssign(groupId);
    const groupMembers = allEmployees?.items?.filter((e) => e.groupId === groupId) ?? [];
    setSelectedMembers(groupMembers.map((m) => m.id));
  };

  const toggleMember = (empId: number) => {
    setSelectedMembers((prev) =>
      prev.includes(empId) ? prev.filter((id) => id !== empId) : [...prev, empId]
    );
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">小组管理</h1>
            <p className="text-sm text-muted-foreground mt-1">创建和管理评分小组</p>
          </div>
          <Button onClick={() => setShowCreate(true)} size="sm">
            <Plus className="mr-2 h-4 w-4" />
            创建小组
          </Button>
        </div>

        <Card className="border-border/50 shadow-sm">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-16">ID</TableHead>
                  <TableHead>小组名称</TableHead>
                  <TableHead>所属部门</TableHead>
                  <TableHead>备注</TableHead>
                  <TableHead className="w-20">状态</TableHead>
                  <TableHead className="w-48 text-right">操作</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 6 }).map((_, j) => (
                        <TableCell key={j}>
                          <Skeleton className="h-4 w-full" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : groupList && groupList.length > 0 ? (
                  groupList.map((g) => (
                    <TableRow key={g.id}>
                      <TableCell className="font-mono text-xs">{g.id}</TableCell>
                      <TableCell className="font-medium">{g.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {depts?.find((d) => d.id === g.departmentId)?.name || "-"}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {g.remark || "-"}
                      </TableCell>
                      <TableCell>
                        <Badge variant={g.isActive ? "default" : "secondary"}>
                          {g.isActive ? "活跃" : "停用"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-1 justify-end">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => setShowMembers(g.id)}
                          >
                            <Users className="mr-1 h-3 w-3" />
                            成员
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => openEdit(g)}
                          >
                            <Settings className="mr-1 h-3 w-3" />
                            编辑
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => openAssign(g.id)}
                          >
                            <Pencil className="mr-1 h-3 w-3" />
                            分配
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      暂无小组，请点击"创建小组"
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Create Group Dialog */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>创建小组</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>小组名称</Label>
              <Input
                value={newGroup.name}
                onChange={(e) => setNewGroup((p) => ({ ...p, name: e.target.value }))}
                placeholder="请输入小组名称"
              />
            </div>
            <div className="space-y-2">
              <Label>所属部门</Label>
              <Select
                value={newGroup.departmentId}
                onValueChange={(v) => setNewGroup((p) => ({ ...p, departmentId: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择部门（可选）" />
                </SelectTrigger>
                <SelectContent>
                  {depts?.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>备注</Label>
              <Input
                value={newGroup.remark}
                onChange={(e) => setNewGroup((p) => ({ ...p, remark: e.target.value }))}
                placeholder="可选备注"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreate(false)}>
              取消
            </Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              创建
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Group Dialog */}
      <Dialog open={!!showEdit} onOpenChange={() => setShowEdit(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>编辑小组</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>小组名称</Label>
              <Input
                value={editGroup.name}
                onChange={(e) => setEditGroup((p) => ({ ...p, name: e.target.value }))}
                placeholder="请输入小组名称"
              />
            </div>
            <div className="space-y-2">
              <Label>所属部门</Label>
              <Select
                value={editGroup.departmentId}
                onValueChange={(v) => setEditGroup((p) => ({ ...p, departmentId: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="选择部门（可选）" />
                </SelectTrigger>
                <SelectContent>
                  {depts?.map((d) => (
                    <SelectItem key={d.id} value={String(d.id)}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>备注</Label>
              <Input
                value={editGroup.remark}
                onChange={(e) => setEditGroup((p) => ({ ...p, remark: e.target.value }))}
                placeholder="可选备注"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEdit(null)}>
              取消
            </Button>
            <Button onClick={handleEdit} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              保存
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Members Dialog */}
      <Dialog open={!!showMembers} onOpenChange={() => setShowMembers(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>小组成员</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[400px]">
            {members && members.length > 0 ? (
              <div className="space-y-2">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center gap-3 p-2 rounded-lg border border-border/50"
                  >
                    <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium text-primary">
                      {m.name.charAt(0)}
                    </div>
                    <div>
                      <p className="text-sm font-medium">{m.name}</p>
                      <p className="text-xs text-muted-foreground">{m.jobNo || "无工号"}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">暂无成员</p>
            )}
          </ScrollArea>
        </DialogContent>
      </Dialog>

      {/* Assign Members Dialog */}
      <Dialog open={!!showAssign} onOpenChange={() => setShowAssign(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>分配成员</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[400px]">
            <div className="space-y-1">
              {allEmployees?.items
                ?.filter((e) => e.employmentStatus === 1)
                .map((emp) => (
                  <label
                    key={emp.id}
                    className="flex items-center gap-3 p-2 rounded-lg hover:bg-accent cursor-pointer"
                  >
                    <Checkbox
                      checked={selectedMembers.includes(emp.id)}
                      onCheckedChange={() => toggleMember(emp.id)}
                    />
                    <div className="flex-1">
                      <p className="text-sm font-medium">{emp.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {emp.jobNo || "无工号"} ·{" "}
                        {depts?.find((d) => d.id === emp.departmentId)?.name || "未分配"}
                      </p>
                    </div>
                    {emp.groupId && emp.groupId !== showAssign && (
                      <Badge variant="outline" className="text-xs">
                        已在其他组
                      </Badge>
                    )}
                  </label>
                ))}
            </div>
          </ScrollArea>
          <DialogFooter>
            <p className="text-sm text-muted-foreground mr-auto">已选 {selectedMembers.length} 人</p>
            <Button variant="outline" onClick={() => setShowAssign(null)}>
              取消
            </Button>
            <Button onClick={handleAssign} disabled={assignMutation.isPending}>
              {assignMutation.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              确认分配
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}
