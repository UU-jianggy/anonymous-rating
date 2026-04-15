import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BarChart3, Trophy, Droplets, EyeOff, TrendingUp } from "lucide-react";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";

export default function Reports() {
  const { data: campaigns } = trpc.campaign.list.useQuery();
  const [selectedCampaign, setSelectedCampaign] = useState<string>("");
  const campaignId = selectedCampaign ? Number(selectedCampaign) : 0;

  const { data: progress, isLoading: progressLoading } = trpc.campaign.progress.useQuery(
    { id: campaignId },
    { enabled: campaignId > 0 }
  );
  const { data: summary, isLoading: summaryLoading } = trpc.report.summary.useQuery(
    { campaignId },
    { enabled: campaignId > 0 }
  );
  const { data: trend, isLoading: trendLoading } = trpc.report.monthlyTrend.useQuery();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">结果报表</h1>
          <p className="text-sm text-muted-foreground mt-1">查看评分活动的提交进度、汇总结果和月度趋势</p>
        </div>

        <Tabs defaultValue="campaign">
          <TabsList>
            <TabsTrigger value="campaign">活动报表</TabsTrigger>
            <TabsTrigger value="trend">月度趋势</TabsTrigger>
          </TabsList>

          {/* Campaign Report Tab */}
          <TabsContent value="campaign" className="mt-4 space-y-6">
            <Select value={selectedCampaign} onValueChange={setSelectedCampaign}>
              <SelectTrigger className="w-[300px] h-9">
                <SelectValue placeholder="选择活动查看报表" />
              </SelectTrigger>
              <SelectContent>
                {campaigns?.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name} ({c.monthKey})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {campaignId > 0 ? (
              <div className="space-y-6">
                {/* Progress Card */}
                <Card className="border-border/50 shadow-sm">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base font-medium flex items-center gap-2">
                      <BarChart3 className="h-4 w-4 text-primary" />
                      提交进度
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {progressLoading ? (
                      <div className="space-y-3">
                        <Skeleton className="h-6 w-32" />
                        <Skeleton className="h-3 w-full" />
                      </div>
                    ) : progress ? (
                      <div className="space-y-4">
                        <div className="flex items-baseline gap-3">
                          <span className="text-3xl font-bold">{progress.submittedRate}%</span>
                          <span className="text-sm text-muted-foreground">
                            ({progress.submittedCount}/{progress.totalVoters} 人已提交)
                          </span>
                        </div>
                        <Progress value={progress.submittedRate} className="h-2" />
                        {progress.groupProgress && progress.groupProgress.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
                            {progress.groupProgress.map((g: any) => {
                              const rate =
                                g.totalVoters > 0
                                  ? Math.round((g.submittedCount / g.totalVoters) * 100)
                                  : 0;
                              return (
                                <div key={g.groupId} className="p-3 rounded-lg border border-border/50">
                                  <div className="flex items-center justify-between mb-2">
                                    <span className="text-sm font-medium">{g.groupName}</span>
                                    <span className="text-xs text-muted-foreground">
                                      {g.submittedCount}/{g.totalVoters}
                                    </span>
                                  </div>
                                  <Progress value={rate} className="h-1.5" />
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">暂无数据</p>
                    )}
                  </CardContent>
                </Card>

                {/* Summary Cards */}
                {summaryLoading ? (
                  <Skeleton className="h-48 w-full" />
                ) : summary?.groups && summary.groups.length > 0 ? (
                  summary.groups.map((g: any) => (
                    <Card key={g.groupId} className="border-border/50 shadow-sm">
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-base font-medium">{g.groupName}</CardTitle>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className="text-xs">
                              有效提交: {g.validSubmitCount}
                            </Badge>
                            {g.hidden && (
                              <Badge variant="secondary" className="text-xs">
                                <EyeOff className="mr-1 h-3 w-3" />
                                未达最小提交数
                              </Badge>
                            )}
                          </div>
                        </div>
                      </CardHeader>
                      {!g.hidden && (
                        <CardContent>
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            {/* Impression Rank */}
                            <div>
                              <h4 className="text-sm font-medium flex items-center gap-2 mb-3">
                                <Trophy className="h-4 w-4 text-amber-500" />
                                印象分排名（平均排名，越小越好）
                              </h4>
                              <Table>
                                <TableHeader>
                                  <TableRow className="hover:bg-transparent">
                                    <TableHead className="w-12">排名</TableHead>
                                    <TableHead>姓名</TableHead>
                                    <TableHead className="text-right">平均排名</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {g.impressionRankResult?.map((r: any, idx: number) => (
                                    <TableRow key={r.targetMemberId}>
                                      <TableCell>
                                        {idx < 3 ? (
                                          <span
                                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                                              idx === 0
                                                ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                                                : idx === 1
                                                ? "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300"
                                                : "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
                                            }`}
                                          >
                                            {idx + 1}
                                          </span>
                                        ) : (
                                          <span className="text-sm text-muted-foreground">{idx + 1}</span>
                                        )}
                                      </TableCell>
                                      <TableCell className="font-medium">{r.employeeName}</TableCell>
                                      <TableCell className="text-right font-mono">{r.avgRank}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>

                            {/* Hygiene Score */}
                            <div>
                              <h4 className="text-sm font-medium flex items-center gap-2 mb-3">
                                <Droplets className="h-4 w-4 text-blue-500" />
                                卫生分均值
                              </h4>
                              <div className="p-6 rounded-lg border border-border/50 text-center">
                                <p className="text-4xl font-bold text-primary">{g.avgHygieneScore}</p>
                                <p className="text-sm text-muted-foreground mt-2">小组平均卫生分</p>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      )}
                    </Card>
                  ))
                ) : (
                  <Card className="border-border/50 shadow-sm">
                    <CardContent className="py-12 text-center text-muted-foreground">
                      暂无汇总数据
                    </CardContent>
                  </Card>
                )}
              </div>
            ) : (
              <Card className="border-border/50 shadow-sm">
                <CardContent className="py-12 text-center text-muted-foreground">
                  请先选择一个活动查看报表
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Monthly Trend Tab */}
          <TabsContent value="trend" className="mt-4 space-y-6">
            <Card className="border-border/50 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-medium flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" />
                  提交率月度趋势
                </CardTitle>
              </CardHeader>
              <CardContent>
                {trendLoading ? (
                  <Skeleton className="h-64 w-full" />
                ) : trend && trend.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={trend}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="monthKey" className="text-xs" />
                      <YAxis className="text-xs" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--popover))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                          color: "hsl(var(--popover-foreground))",
                        }}
                      />
                      <Legend />
                      <Bar dataKey="submittedRate" name="提交率(%)" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-8">暂无趋势数据</p>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/50 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-medium flex items-center gap-2">
                  <Droplets className="h-4 w-4 text-blue-500" />
                  卫生分月度趋势
                </CardTitle>
              </CardHeader>
              <CardContent>
                {trendLoading ? (
                  <Skeleton className="h-64 w-full" />
                ) : trend && trend.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={trend}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="monthKey" className="text-xs" />
                      <YAxis domain={[0, 100]} className="text-xs" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--popover))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                          color: "hsl(var(--popover-foreground))",
                        }}
                      />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="avgHygieneScore"
                        name="平均卫生分"
                        stroke="hsl(var(--primary))"
                        strokeWidth={2}
                        dot={{ fill: "hsl(var(--primary))", r: 4 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-8">暂无趋势数据</p>
                )}
              </CardContent>
            </Card>

            {/* Trend Data Table */}
            {trend && trend.length > 0 && (
              <Card className="border-border/50 shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-medium">趋势数据明细</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>月份</TableHead>
                        <TableHead>活动名称</TableHead>
                        <TableHead>参评人数</TableHead>
                        <TableHead>已提交</TableHead>
                        <TableHead>提交率</TableHead>
                        <TableHead>平均卫生分</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {trend.map((t: any) => (
                        <TableRow key={t.monthKey}>
                          <TableCell className="font-medium">{t.monthKey}</TableCell>
                          <TableCell className="text-sm">{t.campaignName}</TableCell>
                          <TableCell>{t.totalVoters}</TableCell>
                          <TableCell>{t.submittedCount}</TableCell>
                          <TableCell>
                            <Badge variant={t.submittedRate >= 80 ? "default" : "secondary"}>
                              {t.submittedRate}%
                            </Badge>
                          </TableCell>
                          <TableCell className="font-mono">{t.avgHygieneScore}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
