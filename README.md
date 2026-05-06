# DataCanvas - 实时协作数据可视化工作台

一个基于 React + Vite + Supabase 的实时协作数据可视化平台。

## 技术栈

- **前端框架**: React 18 + TypeScript
- **构建工具**: Vite
- **状态管理**: Zustand
- **拖拽**: @dnd-kit
- **图表**: Recharts
- **后端/数据库**: Supabase (PostgreSQL)
- **CSV解析**: PapaParse

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置 Supabase

1. 在 [Supabase](https://supabase.com) 创建项目
2. 复制 `.env.example` 为 `.env`
3. 填入你的 Supabase URL 和 Anon Key:

```bash
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

### 3. 初始化数据库

在 Supabase SQL Editor 中执行 `database-schema.sql` 文件。

### 4. 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:5173

## 功能特性

### 第一阶段 (已完成)
- ✅ 项目初始化 (Vite + React + TypeScript)
- ✅ Supabase Auth 集成 (GitHub OAuth + 邮箱登录)
- ✅ 拖拽画布 (@dnd-kit)
- ✅ 基础图表组件 (Recharts: 折线图、柱状图、饼图、面积图)
- ✅ CSV 上传与解析 (PapaParse)
- ✅ 数据绑定面板
- ✅ 仪表盘保存/加载

### 第二阶段 (待开发)
- ⏳ Yjs 实时协作集成
- ⏳ 光标同步 (Awareness API)
- ⏳ 权限控制 (Supabase RLS)

### 第三阶段 (待开发)
- ⏳ Three.js 3D 组件接入
- ⏳ 更多图表类型
- ⏳ 外部 API 数据源

## 使用指南

1. **登录**: 使用 GitHub OAuth 或邮箱登录
2. **上传数据**: 点击"数据"标签页，上传 CSV 文件
3. **添加组件**: 从左侧组件库拖拽图表到画布
4. **绑定数据**: 选中组件，在右侧属性面板选择数据源和字段
5. **保存仪表盘**: 点击右上角"保存"按钮

## 项目结构

```
src/
├── components/        # React 组件
│   ├── Auth.tsx       # 认证组件
│   ├── Canvas.tsx     # 画布编辑器
│   ├── ComponentPanel.tsx  # 组件面板
│   ├── DataUploader.tsx    # 数据上传
│   ├── DashboardManager.tsx # 仪表盘管理
│   ├── Header.tsx     # 头部导航
│   └── PropertyPanel.tsx   # 属性面板
├── lib/               # 工具库
│   ├── supabase.ts    # Supabase 客户端
│   └── dashboard.ts   # 仪表盘 CRUD
├── store/             # 状态管理
│   └── canvasStore.ts # Zustand store
├── types/             # TypeScript 类型
│   └── index.ts
└── App.tsx            # 主应用组件
```

## License

MIT
