import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useLocation } from "wouter";
import { Shield, Users, BarChart3, ArrowRight } from "lucide-react";
import { useTheme } from "@/contexts/ThemeContext";

export default function Home() {
  const [, setLocation] = useLocation();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-primary/5 flex flex-col">
      {/* Top bar */}
      <header className="flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
            <Shield className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="font-semibold tracking-tight">匿名评分系统</span>
        </div>
        <Button variant="ghost" size="sm" onClick={toggleTheme}>
          {theme === "dark" ? "☀️ 浅色" : "🌙 深色"}
        </Button>
      </header>

      {/* Hero */}
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="max-w-2xl w-full text-center space-y-8">
          <div className="space-y-3">
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight bg-gradient-to-r from-foreground to-foreground/60 bg-clip-text text-transparent">
              匿名月度评分系统
            </h1>
            <p className="text-lg text-muted-foreground max-w-md mx-auto">
              公正透明的员工互评平台，保护隐私、量化表现、驱动成长
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-lg mx-auto">
            <Card
              className="group cursor-pointer border-border/50 hover:border-primary/50 transition-all hover:shadow-lg hover:shadow-primary/5"
              onClick={() => setLocation("/admin/login")}
            >
              <CardContent className="p-6 text-center space-y-3">
                <div className="mx-auto h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                  <BarChart3 className="h-6 w-6 text-primary" />
                </div>
                <h3 className="font-semibold">管理后台</h3>
                <p className="text-xs text-muted-foreground">
                  组织管理、活动创建、数据报表
                </p>
                <div className="flex items-center justify-center gap-1 text-xs text-primary font-medium">
                  进入管理 <ArrowRight className="h-3 w-3" />
                </div>
              </CardContent>
            </Card>

            <Card
              className="group cursor-pointer border-border/50 hover:border-primary/50 transition-all hover:shadow-lg hover:shadow-primary/5"
              onClick={() => setLocation("/h5/entry")}
            >
              <CardContent className="p-6 text-center space-y-3">
                <div className="mx-auto h-12 w-12 rounded-xl bg-emerald-500/10 flex items-center justify-center group-hover:bg-emerald-500/20 transition-colors">
                  <Users className="h-6 w-6 text-emerald-500" />
                </div>
                <h3 className="font-semibold">匿名评分</h3>
                <p className="text-xs text-muted-foreground">
                  输入令牌、匿名打分、安全提交
                </p>
                <div className="flex items-center justify-center gap-1 text-xs text-emerald-500 font-medium">
                  开始评分 <ArrowRight className="h-3 w-3" />
                </div>
              </CardContent>
            </Card>
          </div>

          <p className="text-xs text-muted-foreground">
            所有评分均匿名处理，系统不记录评分者身份信息
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center py-4 text-xs text-muted-foreground">
        匿名月度评分系统 &copy; {new Date().getFullYear()}
      </footer>
    </div>
  );
}
