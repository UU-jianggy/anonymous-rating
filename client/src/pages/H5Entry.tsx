import { useState, useEffect } from "react";
import { useLocation, useRoute } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Shield, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

const errorMessages: Record<string, string> = {
  invalid_token: "令牌无效，请检查后重试",
  token_used: "此令牌已使用，不可重复评分",
  token_expired: "此令牌已作废",
  campaign_not_found: "活动不存在",
  campaign_not_active: "活动未开启或已关闭",
};

export default function H5Entry() {
  const [, params] = useRoute("/h5/entry/:token");
  const [, setLocation] = useLocation();
  const [token, setToken] = useState(params?.token || "");
  const [error, setError] = useState<string | null>(null);

  const claimMutation = trpc.entry.claim.useMutation({
    onSuccess: (data) => {
      if (data.success && data.sessionToken && data.campaignId) {
        // Store session info
        sessionStorage.setItem("anon_session", data.sessionToken);
        sessionStorage.setItem("anon_campaign_id", String(data.campaignId));
        sessionStorage.setItem("anon_expires", data.expiresAt || "");
        setLocation("/h5/rating");
      }
    },
    onError: (err) => {
      const msg = errorMessages[err.message] || err.message || "验证失败";
      setError(msg);
    },
  });

  useEffect(() => {
    if (params?.token) {
      setToken(params.token);
      claimMutation.mutate({ entryToken: params.token });
    }
  }, [params?.token]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) { toast.error("请输入令牌"); return; }
    setError(null);
    claimMutation.mutate({ entryToken: token.trim() });
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 flex items-center justify-center p-4">
      <Card className="w-full max-w-[400px] shadow-lg border-border/50">
        <CardHeader className="text-center pb-2 pt-8">
          <div className="mx-auto mb-4 h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center">
            <Shield className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-xl font-semibold tracking-tight">匿名月度评分</h1>
          <p className="text-sm text-muted-foreground mt-1">请输入您收到的评分令牌</p>
        </CardHeader>
        <CardContent className="px-6 pb-8">
          {error ? (
            <div className="mb-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 flex items-start gap-2">
              <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
              <p className="text-sm text-destructive">{error}</p>
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">评分令牌</label>
              <Input
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="请粘贴您的评分令牌"
                className="h-12 text-center font-mono tracking-wider"
                autoFocus
              />
            </div>
            <Button
              type="submit"
              className="w-full h-11 font-medium"
              disabled={claimMutation.isPending}
            >
              {claimMutation.isPending ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />验证中...</>
              ) : "进入评分"}
            </Button>
          </form>

          <div className="mt-6 p-3 rounded-lg bg-muted/50 space-y-1.5">
            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground/70">匿名保护：</span>
              您的身份信息不会在评分过程中被记录或展示
            </p>
            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground/70">一次性令牌：</span>
              每个令牌仅可使用一次，提交后不可修改
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
