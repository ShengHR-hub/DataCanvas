# DataCanvas 开发状态存档

> **存档时间**: 2026-05-06
> **阶段**: 第三阶段 - Supabase 数据持久化 (核心已完成)
> **下次启动**: 读取此文件恢复上下文

---

## 一、当前架构基石

### 1.1 渲染架构：useSyncExternalStore 细粒度订阅方案

**核心原则**: Zustand 降级为只读视图，Yjs 作为唯一数据真相。

```
数据流架构：

Write-Path (用户操作):
  CanvasComponentItem 拖拽/编辑
    → canvasStore.updateComponent()
      → yUpdateComponent() 直接写 Y.Map
        → Yjs CRDT 自动合并

Read-Path (Yjs → UI，极致性能隔离):
  Y.Map 变更
    → yMap.observe() 触发 callback
      → useSyncExternalStore 的 getSnapshot 被调用
        → 浅比较：值没变 → 返回旧缓存引用 (===)
                 值变了 → 更新缓存 → 返回新引用
          → React 用 Object.is 比较：相同则跳过，不同才重渲染
```

**关键文件职责**:

| 文件 | 职责 |
|------|------|
| `src/store/yjsStore.ts` | Y.Doc 单例 + WebSocket Provider + Awareness + 细粒度 Hooks |
| `src/store/canvasStore.ts` | Zustand store，只管理本地状态 (selectedComponentId, dataSources) |
| `src/components/Canvas.tsx` | 使用 `useComponentIds()` 只监听组件数量变化 |
| `src/components/CanvasComponentItem.tsx` | 使用 `useYMapValue(componentId)` 只监听自己的 Y.Map |

**性能隔离原理**:
- 拖拽组件 A → 只有 A 的 `useYMapValue` 触发重渲染
- 父组件 Canvas 使用 `useComponentIds()` 只监听 key 变化 (添加/删除)
- B/C/D 等其他组件完全不受影响，O(1) 级别重渲染

### 1.2 协作服务器：官方引擎本地化

**技术选型**: y-websocket@1.5.4 的 `setupWSConnection`

```
服务器架构:

ws-server.cjs (Node.js)
├── http.createServer() — 提供 HTTP 端点
├── WebSocket.Server — 接受 WS 连接
└── setupWSConnection(ws, req) — 官方引擎接管
    ├── 心跳检测 (Ping/Pong)
    ├── 断线拦截
    ├── awareness.removeStates 自动广播 (消灭幽灵光标)
    └── 文档同步协议
```

**运行环境**:
- 服务器地址: `ws://localhost:1235`
- 启动命令: `npm run ws-server` 或 `node ws-server.cjs`
- 房间名: `data-canvas-collab-room-2024-unique`

**文件格式**: `.cjs` (CommonJS)，因为 y-websocket@1.5.4 使用 CommonJS，而项目是 ES Module (`"type": "module"`)

### 1.3 Awareness 感知层

```typescript
// 广播当前用户的选中状态
setLocalSelection(componentId: string | null)

// 订阅其他在线用户
useCollaborators(): Collaborator[]

// 获取谁在看某个组件
useComponentCollaborators(componentId: string): Collaborator[]
```

**UI 表现**:
- 协作者选中的组件显示彩色边框
- 组件 header 显示协作者指示点 (彩色圆点 + 脉冲动画)
- 点击空白区域清除 Awareness 状态

---

## 二、已攻克的难点

### 2.1 渲染风暴 (死循环) — 已解决

**问题根因**:
`useSyncExternalStore` 的 `getSnapshot` 每次返回新对象/数组引用：
```tsx
// 错误写法 — 每次创建新引用 → Object.is 比较失败 → 无限循环
() => Array.from(yComponents.keys())  // 新数组
() => yMapToComponent(yMap)           // 新对象
```

**解决方案**: 用 `useRef` 缓存上一次的返回值，手动浅比较值是否变化，复用旧引用。

```typescript
function useYMapValue(componentId: string): ChartComponent | null {
  const cacheRef = useRef<ChartComponent | null>(null)

  const getSnapshot = useCallback(() => {
    const yMap = yComponents.get(componentId)
    if (!yMap) { ... return null }

    const newValue = yMapToComponent(yMap)
    // 只有当值实际变化时才更新缓存引用
    if (!shallowEqual(cacheRef.current, newValue)) {
      cacheRef.current = newValue
    }
    return cacheRef.current  // 值没变，返回旧引用 ===
  }, [componentId])

  return useSyncExternalStore(subscribe, getSnapshot)
}
```

**浅比较函数** (含 props):
```typescript
function shallowEqual(a: ChartComponent | null, b: ChartComponent | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return (
    a.id === b.id && a.type === b.type &&
    a.x === b.x && a.y === b.y &&
    a.width === b.width && a.height === b.height &&
    a.dataSourceId === b.dataSourceId &&
    a.xField === b.xField && a.yField === b.yField &&
    JSON.stringify(a.props) === JSON.stringify(b.props)
  )
}
```

### 2.2 幽灵光标 (Ghost Awareness) — 已解决

**问题根因**:
手写的 WebSocket 服务器只是"无脑转发" ArrayBuffer，不处理断线时的 awareness 状态清理。当用户关闭浏览器，其 `selectedComponentId` 状态残留在其他客户端。

**解决方案**:
切换到 y-websocket@1.5.4 的官方 `setupWSConnection` 引擎，它内置了：
- 心跳检测 (Ping/Pong)：超时自动断开
- `awareness.removeStates` 自动广播：断线时通知所有客户端清理该用户状态

### 2.3 @dnd-kit 上下文嵌套错误 — 已解决

**问题根因**:
DndContext 被限制在 Canvas.tsx 内部，但 ComponentPanel.tsx 中的 `useDraggable` 调用位于 DndContext 外部。

**解决方案**:
将 DndContext 提升到 App.tsx 层级，包裹整个 main-container。

### 2.4 闭包陷阱 (Stale Closure) — 已解决

**问题根因**:
Canvas.tsx 中 `handleComponentMouseDown` 在 mousedown 闭包中读取异步更新的 React State。

**解决方案**:
彻底移除手写 mousemove，统一使用 @dnd-kit 的 delta 计算位移。

---

## 三、下一步启航计划

### 3.1 核心目标：Yjs CRDT 数据 → Supabase 永久保存

**问题**: 当前 Yjs 数据只存在于内存和 WebSocket 连接中，刷新页面或服务器重启后数据丢失。

**目标**: 将 Yjs 的 CRDT 更新流持久化到 Supabase PostgreSQL，实现：
- 仪表盘数据永久保存
- 多设备/多会话数据同步
- 历史版本管理（可选）

### 3.2 已实现：客户端 Leader Election 保存策略

**架构**: 纯前端选主 + 防抖保存

```
保存触发点:
1. Leader 监听 yDoc.on('update') — 过滤 origin===provider 的远程更新
2. 5 秒防抖 — 频繁操作不轰炸数据库
3. 30 秒上限 — 最多丢 30 秒数据

数据格式:
- Y.encodeStateAsUpdate(yDoc) → Uint8Array → Base64 TEXT
- dashboards.yjs_state 字段存储
- content JSON 字段保留向后兼容 (降级加载)
```

**关键文件职责 (已更新)**:

| 文件 | 新增职责 |
|------|---------|
| `src/store/yjsStore.ts` | Leader Election + 防抖保存 + loadYjsState |
| `src/store/canvasStore.ts` | setDashboard 不再写 Yjs (由 DashboardManager 统一调度) |
| `src/components/DashboardManager.tsx` | 进入仪表盘时: loadYjsState → setDashboard → enablePersistence → connect |

**加载流程 (Hydration)**:
```
用户点击"打开"仪表盘
  → loadYjsState(dashboardId)
    → 有 yjs_state? → Y.applyUpdate 恢复二进制状态
    → 无 yjs_state? → 降级用 JSON content → yLoadComponents
  → setDashboard(dashboard)  # 只更新 Zustand 本地状态
  → enablePersistence(id)    # 启用防抖保存
  → provider.connect()       # 连接 WebSocket 协作
```

### 3.3 下一阶段任务清单

```
[x] 1. Yjs 编码/解码 — encodeStateAsUpdate + applyUpdate
[x] 2. Supabase Schema 升级 — 新增 yjs_state TEXT 字段
[x] 3. Leader Election — 基于 Awareness 协议选主
[x] 4. 防抖保存 — 5s debounce + 30s max wait
[x] 5. Hydration 加载 — loadYjsState + JSON 降级
[ ] 6. 手动触发保存 — 关键操作后 (保存按钮、添加/删除组件) 立即保存
[ ] 7. beforeunload 离线保存 — 页面关闭前强制保存
[ ] 8. 离线容灾 (可选) — y-indexeddb 本地持久化
```

### 3.4 技术要点备忘

```typescript
// Yjs 状态编码/解码
import * as Y from 'yjs'

// 导出完整状态
const update = Y.encodeStateAsUpdate(yDoc)

// 导入状态恢复文档
Y.applyUpdate(yDoc, update)

// 监听文档变更
yDoc.on('update', (update: Uint8Array, origin: any) => {
  // 发送到服务器或保存到数据库
})
```

---

## 四、当前项目文件结构

```
DataCanvas/
├── src/
│   ├── store/
│   │   ├── canvasStore.ts    # Zustand (本地状态)
│   │   └── yjsStore.ts       # Yjs 核心 + Hooks + WebSocket
│   ├── components/
│   │   ├── Canvas.tsx        # 画布容器 (useComponentIds)
│   │   ├── CanvasComponentItem.tsx  # 单个组件 (useYMapValue)
│   │   ├── ComponentPanel.tsx       # 组件面板
│   │   ├── PropertyPanel.tsx        # 属性面板
│   │   ├── DataUploader.tsx         # 数据上传
│   │   ├── Header.tsx               # 头部导航
│   │   ├── Auth.tsx                 # 认证组件
│   │   └── DashboardManager.tsx     # 仪表盘管理
│   ├── lib/
│   │   ├── supabase.ts       # Supabase 客户端
│   │   └── dashboard.ts      # 仪表盘 CRUD
│   ├── types/
│   │   └── index.ts          # TypeScript 类型
│   └── App.tsx               # 主应用 (DndContext 在此)
├── ws-server.cjs             # Yjs WebSocket 服务器
├── database-schema.sql       # Supabase 数据库 Schema
├── package.json
└── DATA_CANVAS_STATE.md      # 本文件 — 状态存档
```

---

## 五、启动检查清单

下次启动开发时：

1. **启动 WebSocket 服务器**:
   ```bash
   npm run ws-server
   ```

2. **启动前端开发服务器**:
   ```bash
   npm run dev
   ```

3. **验证连接**:
   - 浏览器控制台显示 `🟢 Yjs WS 状态: connected`
   - 打开两个窗口测试实时同步

4. **继续开发**:
   - 读取本文件恢复上下文
   - 从 "下一步启航计划" 继续
