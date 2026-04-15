import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, XCircle, Clock, AlertTriangle, Shield } from "lucide-react";

type ResultType = "success" | "already_submitted" | "token_expired" | "campaign_closed" | "error";

const resultConfig: Record<ResultType, { icon: typeof CheckCircle2; color: string; bg: string; title: string; desc: string }> = {
  success: {
    icon: CheckCircle2,
    color: "text-emerald-500",
    bg: "bg-emerald-500/10",
    title: "提交成功",
    desc: "感谢您的参与！您的评分已匿名提交，结果将在活动结束后由管理员统一查看。",
  },
  already_submitted: {
    icon: Clock,
    color: "text-amber-500",
    bg: "bg-amber-500/10",
    title: "已提交过评分",
    desc: "您已经完成了本次评分，每个令牌仅可使用一次，不可重复提交。",
  },
  token_expired: {
    icon: XCircle,
    color: "text-destructive",
    bg: "bg-destructive/10",
    title: "令牌已失效",
    desc: "您使用的评分令牌已被作废或过期，如有疑问请联系管理员。",
  },
  campaign_closed: {
    icon: AlertTriangle,
    color: "text-orange-500",
    bg: "bg-orange-500/10",
    title: "活动已关闭",
    desc: "本次评分活动已经结束，无法继续提交评分。",
  },
  error: {
    icon: XCircle,
    color: "text-destructive",
    bg: "bg-destructive/10",
    title: "出现错误",
    desc: "系统遇到了一些问题，请稍后重试或联系管理员。",
  },
};

export default function H5Result() {
  const [, setLocation] = useLocation();
  const [resultType, setResultType] = useState<ResultType>("success");

  useEffect(() => {
    // Determine result type from session storage
    const submitted = sessionStorage.getItem("anon_submitted");
    const errorType = sessionStorage.getItem("anon_error");

    if (errorType) {
      if (errorType === "already_submitted") setResultType("already_submitted");
      else if (errorType === "token_expired") setResultType("token_expired");
      else if (errorType === "campaign_closed") setResultType("campaign_closed");
      else setResultType("error");
      sessionStorage.removeItem("anon_error");
    } else if (submitted) {
      setResultType("success");
    }
  }, []);

  const config = resultConfig[resultType];
  const Icon = config.icon;

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex items-center justify-center p-4">
      <Card className="w-full max-w-[400px] shadow-lg border-border/50">
        <CardContent className="py-10 px-6 text-center">
          <div className={`mx-auto mb-5 h-20 w-20 rounded-full ${config.bg} flex items-center justify-center`}>
            <Icon className={`h-10 w-10 ${config.color}`} />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">{config.title}</h1>
          <p className="text-sm text-muted-foreground mt-3 leading-relaxed">{config.desc}</p>

          <div className="mt-8 space-y-3">
            {resultType !== "success" && (
              <Button
                variant="outline"
                className="w-full"
                onClick={() => {
                  sessionStorage.clear();
                  setLocation("/h5/entry");
                }}
              >
                返回入口
              </Button>
            )}
          </div>

          <div className="mt-8 flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <Shield className="h-3 w-3" />
            <span>匿名评分系统 · 您的身份信息已受到保护</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
