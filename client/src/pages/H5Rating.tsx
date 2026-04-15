import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Trophy, Droplets, Loader2, AlertCircle, CheckCircle2, GripVertical } from "lucide-react";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

type Member = { targetMemberId: number; employeeName: string };
type RankedMember = Member & { rank: number };

function SortableItem({ member, index }: { member: RankedMember; index: number }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: String(member.targetMemberId),
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
    opacity: isDragging ? 0.9 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-2 p-3 rounded-lg border transition-all ${
        isDragging
          ? "border-primary bg-primary/5 shadow-lg scale-[1.02]"
          : "border-border/50 hover:border-border bg-background"
      }`}
    >
      {/* Drag handle */}
      <button
        {...attributes}
        {...listeners}
        className="touch-none h-8 w-8 flex items-center justify-center rounded hover:bg-accent shrink-0 cursor-grab active:cursor-grabbing"
      >
        <GripVertical className="h-4 w-4 text-muted-foreground" />
      </button>

      {/* Rank number */}
      <div
        className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
          index === 0
            ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
            : index === 1
            ? "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
            : index === 2
            ? "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
            : "bg-muted text-muted-foreground"
        }`}
      >
        {index + 1}
      </div>

      {/* Name */}
      <span className="flex-1 text-sm font-medium truncate">{member.employeeName}</span>
    </div>
  );
}

export default function H5Rating() {
  const [, setLocation] = useLocation();
  const sessionToken = sessionStorage.getItem("anon_session") || "";
  const campaignId = Number(sessionStorage.getItem("anon_campaign_id") || "0");
  const startTime = useRef(Date.now());

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const { data: formData, isLoading, error: formError } = trpc.entry.form.useQuery(
    { campaignId, sessionToken },
    {
      enabled: !!sessionToken && campaignId > 0,
      retry: false,
    }
  );

  const [rankedMembers, setRankedMembers] = useState<RankedMember[]>([]);
  const [hygieneScores, setHygieneScores] = useState<Record<number, string>>({});
  const [hygieneErrors, setHygieneErrors] = useState<Record<number, string>>({});

  useEffect(() => {
    if (formData?.members) {
      setRankedMembers(formData.members.map((m, i) => ({ ...m, rank: i + 1 })));
      const scores: Record<number, string> = {};
      formData.members.forEach((m) => {
        scores[m.targetMemberId] = "";
      });
      setHygieneScores(scores);
    }
  }, [formData]);

  // Redirect if no session
  useEffect(() => {
    if (!sessionToken || !campaignId) {
      setLocation("/h5/entry");
    }
  }, [sessionToken, campaignId]);

  // Handle errors -> redirect to result page
  useEffect(() => {
    if (formError) {
      const msg = formError.message;
      if (msg === "already_submitted" || msg === "token_used") {
        sessionStorage.setItem("anon_error", "already_submitted");
        setLocation("/h5/result");
      } else if (msg === "token_expired") {
        sessionStorage.setItem("anon_error", "token_expired");
        setLocation("/h5/result");
      } else if (msg === "campaign_not_active" || msg === "campaign_closed") {
        sessionStorage.setItem("anon_error", "campaign_closed");
        setLocation("/h5/result");
      }
    }
  }, [formError]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setRankedMembers((prev) => {
      const oldIndex = prev.findIndex((m) => String(m.targetMemberId) === active.id);
      const newIndex = prev.findIndex((m) => String(m.targetMemberId) === over.id);
      const newList = arrayMove(prev, oldIndex, newIndex);
      return newList.map((m, i) => ({ ...m, rank: i + 1 }));
    });
  };

  const handleHygieneChange = (memberId: number, value: string) => {
    setHygieneScores((prev) => ({ ...prev, [memberId]: value }));
    if (value === "") {
      setHygieneErrors((prev) => ({ ...prev, [memberId]: "" }));
      return;
    }
    const num = Number(value);
    if (!Number.isInteger(num) || num < 1 || num > 100) {
      setHygieneErrors((prev) => ({ ...prev, [memberId]: "请输入1-100的整数" }));
    } else {
      setHygieneErrors((prev) => ({ ...prev, [memberId]: "" }));
    }
  };

  const submitMutation = trpc.entry.submit.useMutation({
    onSuccess: (data) => {
      if (data.success) {
        sessionStorage.setItem("anon_submitted", "true");
        setLocation("/h5/result");
      }
    },
    onError: (err) => {
      if (err.message === "already_submitted") {
        sessionStorage.setItem("anon_error", "already_submitted");
        setLocation("/h5/result");
      } else {
        toast.error(err.message || "提交失败");
      }
    },
  });

  const validate = (): boolean => {
    let valid = true;
    const newErrors: Record<number, string> = {};
    for (const m of rankedMembers) {
      const val = hygieneScores[m.targetMemberId];
      if (!val || val === "") {
        newErrors[m.targetMemberId] = "请填写卫生分";
        valid = false;
      } else {
        const num = Number(val);
        if (!Number.isInteger(num) || num < 1 || num > 100) {
          newErrors[m.targetMemberId] = "请输入1-100的整数";
          valid = false;
        }
      }
    }
    setHygieneErrors(newErrors);
    if (!valid) toast.error("请检查所有卫生分是否正确填写");
    return valid;
  };

  const handleSubmit = () => {
    if (!validate()) return;
    const duration = Math.round((Date.now() - startTime.current) / 1000);
    submitMutation.mutate({
      campaignId,
      sessionToken,
      submitDurationSeconds: duration,
      impressionScores: rankedMembers.map((m) => ({
        targetMemberId: m.targetMemberId,
        rankScore: m.rank,
      })),
      hygieneScores: rankedMembers.map((m) => ({
        targetMemberId: m.targetMemberId,
        score: Number(hygieneScores[m.targetMemberId]),
      })),
    });
  };

  if (!sessionToken || !campaignId) return null;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex items-center justify-center">
        <div className="text-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
          <p className="text-sm text-muted-foreground">加载评分表单...</p>
        </div>
      </div>
    );
  }

  if (formError) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex items-center justify-center p-4">
        <Card className="w-full max-w-[400px] shadow-lg">
          <CardContent className="py-8 text-center">
            <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-3" />
            <p className="font-medium">无法加载评分表单</p>
            <p className="text-sm text-muted-foreground mt-1">{formError.message}</p>
            <Button className="mt-4" onClick={() => setLocation("/h5/entry")}>
              返回入口
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const allFilled = rankedMembers.every((m) => {
    const val = hygieneScores[m.targetMemberId];
    if (!val) return false;
    const num = Number(val);
    return Number.isInteger(num) && num >= 1 && num <= 100;
  });

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 pb-24">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-background/95 backdrop-blur border-b border-border px-4 py-3">
        <h1 className="text-base font-semibold text-center">
          {formData?.campaignName || "匿名评分"}
        </h1>
        <p className="text-xs text-muted-foreground text-center mt-0.5">
          共 {rankedMembers.length} 位成员 · 请完成印象分排序和卫生分打分
        </p>
      </div>

      <div className="max-w-lg mx-auto p-4 space-y-4">
        {/* Impression Score Section - Drag & Drop */}
        <Card className="shadow-sm border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-500" />
              印象分排序
              <Badge variant="outline" className="text-[10px] ml-auto">
                拖拽排序
              </Badge>
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              拖拽调整排名，第1名为最佳印象，排名不可重复
            </p>
          </CardHeader>
          <CardContent className="space-y-1.5">
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={rankedMembers.map((m) => String(m.targetMemberId))}
                strategy={verticalListSortingStrategy}
              >
                {rankedMembers.map((member, index) => (
                  <SortableItem key={member.targetMemberId} member={member} index={index} />
                ))}
              </SortableContext>
            </DndContext>
          </CardContent>
        </Card>

        {/* Hygiene Score Section */}
        <Card className="shadow-sm border-border/50">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Droplets className="h-4 w-4 text-blue-500" />
              卫生分打分
              <Badge variant="outline" className="text-[10px] ml-auto">
                1-100分
              </Badge>
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              请为每位成员打出 1-100 的卫生分（整数）
            </p>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {rankedMembers.map((member) => (
              <div key={member.targetMemberId} className="space-y-1">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium w-20 shrink-0 truncate">
                    {member.employeeName}
                  </span>
                  <div className="flex-1 relative">
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={hygieneScores[member.targetMemberId] || ""}
                      onChange={(e) =>
                        handleHygieneChange(member.targetMemberId, e.target.value)
                      }
                      placeholder="1-100"
                      className={`h-9 text-center ${
                        hygieneErrors[member.targetMemberId] ? "border-destructive" : ""
                      }`}
                    />
                  </div>
                  {hygieneScores[member.targetMemberId] &&
                    !hygieneErrors[member.targetMemberId] && (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                    )}
                </div>
                {hygieneErrors[member.targetMemberId] && (
                  <p className="text-xs text-destructive pl-[92px]">
                    {hygieneErrors[member.targetMemberId]}
                  </p>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* Fixed Submit Bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-background/95 backdrop-blur border-t border-border p-4 z-50">
        <div className="max-w-lg mx-auto">
          <Button
            onClick={handleSubmit}
            className="w-full h-12 font-medium text-base"
            disabled={!allFilled || submitMutation.isPending}
          >
            {submitMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                提交中...
              </>
            ) : allFilled ? (
              <>
                <CheckCircle2 className="mr-2 h-5 w-5" />
                确认提交
              </>
            ) : (
              "请完成所有评分"
            )}
          </Button>
          <p className="text-[10px] text-muted-foreground text-center mt-2">
            提交后不可修改，请确认无误后再提交
          </p>
        </div>
      </div>
    </div>
  );
}
