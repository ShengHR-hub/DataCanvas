# DataCanvas

> **实时协作数据可视化工作台** — 像 Figma 一样，多人同时拖拽、编辑、观看数据图表。

<p>
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white" alt="React" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/Yjs-CRDT-09B6A2" alt="Yjs" />
  <img src="https://img.shields.io/badge/Supabase-3ECF8E?logo=supabase&logoColor=white" alt="Supabase" />
</p>

---

## 架构概览

```
┌─────────────────────────────────────────────────────────────┐
│                      React 18 + Vite                        │
├─────────────┬──────────────────────────┬────────────────────┤
│  @dnd-kit   │  useSyncExternalStore    │  Recharts          │
│  拖拽引擎    │  细粒度渲染订阅           │  图表渲染器         │
├─────────────┴──────────────────────────┴────────────────────┤
│                    Yjs CRDT 协同层                           │
│  ┌─────────────┐  ┌──────────────┐  ┌────────────────────┐ │
│  │ Y.Doc       │  │ Awareness    │  │ Leader Election    │ │
│  │ 状态合并     │  │ 在线感知      │  │ 选主持久化          │ │
│  └──────┬──────┘  └──────┬───────┘  └────────┬───────────┘ │
├─────────┴────────────────┴───────────────────┴──────────────┤
│  WebSocket (y-websocket)  ←→  Supabase PostgreSQL          │
│  实时双向同步                防抖写入 yjs_state               │
└─────────────────────────────────────────────────────────────┘
```

---

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 配置环境

复制 `.env.example` 为 `.env`，填入 Supabase 凭据：

```bash
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key-here
```

### 3. 初始化数据库

在 Supabase SQL Editor 中执行 `database-schema.sql`。

### 4. 启动

```bash
# 终端 1：启动协作 WebSocket 服务器
npm run ws-server

# 终端 2：启动前端开发服务器
npm run dev
```

访问 `http://localhost:5173`，打开两个浏览器窗口即可体验实时协作。

---

## 路线图

### 第一阶段：基础工作台 (已完成)

- 项目初始化 (Vite + React + TypeScript)
- 拖拽引擎集成 (@dnd-kit PointerSensor)
- 基础图表组件 (折线图、柱状图、饼图、面积图 — Recharts)
- CSV 上传与数据解析 (PapaParse)
- 数据绑定面板与仪表盘基础状态流转 (Zustand)

---

### 第二阶段：硬核实时协同与持久化引擎 (已完成)

> **本阶段攻克了多人协作场景下的并发写入风暴与渲染性能两大核心难题。**

#### CRDT 协同底层

基于 Yjs 构建无冲突实时协作。所有组件数据存储在 `Y.Map` 中，通过 `y-websocket` 的 `setupWSConnection` 引擎实现双向同步。多人同时拖拽、编辑不同组件，数据自动合并，无锁、无冲突。

#### 分布式感知 (Awareness API)

利用 Yjs Awareness 协议实现在线用户感知：

- **状态呼吸灯**：Header 右上角实时显示云端同步状态 (🟢 已同步 /   保存中 / 🔴 离线)
- **协作者高亮**：远端用户选中的组件自动显示彩色边框 + 用户 ID 标签，感知一目了然
- **幽灵光标终结**：官方 `setupWSConnection` 内置心跳检测与 `awareness.removeStates` 广播，断线即清

#### 客户端选主 + 防抖持久化

独创基于 Awareness 协议的 **Leader Election** 机制，零额外开销：

```
所有在线客户端
    │
    ├── awareness.on('change') → 比较 clientId → 最小者当选 Leader
    │
    └── 只有 Leader 监听 yDoc.on('update')
            │
            ├── 5s 防抖：频繁操作不轰炸数据库
            ├── 30s 上限：最多丢 30 秒数据
            └── Y.encodeStateAsUpdate() → Base64 → Supabase upsert
```

**关键设计决策**：
- Leader 充当房间"代理网关"，接收本地 + 远端所有变更后防抖全量保存
- 保存成功后检查 `provider.wsconnected`，避免竞态条件覆盖离线状态
- 保留 JSON `content` 字段作为降级加载路径，新旧格式平滑过渡

#### 细粒度渲染隔离

面对 "拖一个组件、全部重渲染" 的 O(N) 性能刺客，用 `useSyncExternalStore` 重构了整条订阅链：

| Hook | 订阅源 | 隔离策略 | 效果 |
|------|--------|---------|------|
| `useComponentIds` | `yComponents` (Y.Map) | 比较 key 数组引用 | 只有组件增减时才重渲染父级 |
| `useYMapValue(id)` | 单个 `Y.Map` | `shallowEqual` 逐字段比较 | 只有自身属性变化时才重渲染 |
| `useComponentCollaborators(id)` | `awareness` | `collaboratorsEqual` 逐项比较 | 只有选中自己的协作者增减时才重渲染 |

**渲染隔离验证**：拖拽组件 A → 只有 A 重渲染，B/C/D/.../N 完全不受影响。

---

### 第三阶段：SaaS 化商业演进 (待开发)

- 用户通行证：Supabase Auth 鉴权集成 (GitHub OAuth + 邮箱登录)
- 数据安全网：开启 Supabase RLS (行级安全策略) 权限控制
- 内容流转与社交：
  - 仪表盘一键导出 (PNG / PDF / JSON)
  - 多级权限分享链接 (只读 / 可编辑)
  - 沉浸式 Cursor Chat (光标聊天)

---

### 第四阶段：生态拓展 (待开发)

- 接入外部 API 实时数据源 (REST / GraphQL / WebSocket)
- Three.js 3D 可视化组件接入
- 更多图表类型 (雷达图、桑基图、热力图)

---

## 项目结构

```
DataCanvas/
├── src/
│   ├── components/
│   │   ├── Canvas.tsx               # 画布容器 (useComponentIds 细粒度订阅)
│   │   ├── CanvasComponentItem.tsx   # 单组件渲染 (useYMapValue + 协作者高亮)
│   │   ├── ComponentPanel.tsx        # 组件面板 (拖拽源)
│   │   ├── PropertyPanel.tsx         # 属性编辑面板
│   │   ├── DataUploader.tsx          # CSV 数据上传
│   │   ├── Header.tsx                # 头部 (同步状态呼吸灯 + 保存)
│   │   ├── DashboardManager.tsx      # 仪表盘管理 (Hydration 入口)
│   │   └── Auth.tsx                  # 认证组件
│   ├── store/
│   │   ├── yjsStore.ts              # Yjs 核心 — CRDT + Awareness + Leader Election + 防抖持久化
│   │   └── canvasStore.ts           # Zustand — 本地 UI 状态 (selectedId, dataSources)
│   ├── lib/
│   │   ├── supabase.ts              # Supabase 客户端初始化
│   │   └── dashboard.ts             # 仪表盘 CRUD + 匿名创建
│   └── types/
│       └── index.ts                 # TypeScript 类型定义
├── ws-server.cjs                    # Yjs WebSocket 协作服务器 (setupWSConnection)
├── database-schema.sql              # Supabase 数据库 Schema
├── DATA_CANVAS_STATE.md             # 开发状态存档
└── package.json
```

---

## License

MIT
