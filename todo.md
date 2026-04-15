# Project TODO

## 数据库与后端
- [x] 数据库Schema设计（13张表：departments, groups, employees, admin_users, campaigns, campaign_group_members, campaign_voters, anon_sessions, submission_batches, impression_scores, hygiene_scores, audit_logs, org_sync_logs）
- [x] 执行数据库迁移SQL
- [x] 管理员登录与JWT鉴权（super_admin/admin/viewer三级角色）
- [x] 组织架构管理API（部门列表、员工列表、同步日志）
- [x] 小组管理API（创建/编辑小组、成员分配、小组列表）
- [x] 活动管理API（创建活动、冻结快照、生成资格、状态变更）
- [x] 令牌管理API（查看资格状态、重置令牌、作废令牌）
- [x] 结果报表API（提交进度、小组汇总、月度趋势）
- [x] 审计日志API（登录日志、操作日志列表）
- [x] H5匿名端API（令牌校验、签发会话、获取评分表单、提交评分、查询状态）

## 管理端前端
- [x] 全局布局与导航（DashboardLayout侧边栏）
- [x] 管理员登录页面
- [x] 仪表盘首页（统计概览）
- [x] 组织架构页面（部门列表、员工列表、同步日志）
- [x] 小组管理页面（小组CRUD、成员分配）
- [x] 活动管理页面（创建活动、冻结快照、生成资格、状态管理）
- [x] 令牌管理页面（资格列表、重置/作废操作）
- [x] 结果报表页面（提交进度、小组汇总、月度趋势图）
- [x] 审计日志页面（日志列表与筛选）

## H5匿名评分端
- [x] 入口页（令牌输入与校验）
- [x] 评分页（印象分拖拽排序1~N不重复 + 卫生分输入1~100 + 实时校验）
- [x] 结果页（提交成功、令牌失效、已提交、活动关闭等状态）

## 测试
- [ ] 后端核心业务逻辑测试

## 风格与主题
- [x] 深色商务+科技蓝光融合风格CSS主题
- [x] 深色/浅色一键切换功能
