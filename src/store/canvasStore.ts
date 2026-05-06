import { create } from 'zustand'
import { DataSource, Dashboard } from '../types'
import {
  yAddComponent,
  yUpdateComponent,
  yRemoveComponent,
  yClearComponents,
} from './yjsStore'

// ============================================================
// Zustand Store — 只管理 非协作 的本地状态
// ============================================================

interface CanvasState {
  // 当前仪表盘
  currentDashboard: Dashboard | null
  selectedComponentId: string | null

  // 数据源 (本地状态，暂不接入协作)
  dataSources: DataSource[]

  // 操作 (写入路径 → 转发到 Yjs)
  setDashboard: (dashboard: Dashboard) => void
  addComponent: (component: any) => void
  updateComponent: (id: string, updates: Record<string, any>) => void
  removeComponent: (id: string) => void
  selectComponent: (id: string | null) => void

  addDataSource: (source: DataSource) => void
  removeDataSource: (id: string) => void

  clearCanvas: () => void
}

export const useCanvasStore = create<CanvasState>((set) => ({
  currentDashboard: null,
  selectedComponentId: null,
  dataSources: [],

  // 加载仪表盘 → 更新本地状态
  // 注意：Yjs 数据由 loadYjsState 从 Supabase 恢复
  // 若无 Yjs 状态，才用 JSON content 降级填充
  setDashboard: (dashboard) => {
    set({
      currentDashboard: dashboard,
      dataSources: dashboard.dataSources,
    })
  },

  // 写入 Yjs (Yjs observe → 仅变更的 CanvasComponentItem 重渲染)
  addComponent: (component) => {
    yAddComponent(component)
  },

  updateComponent: (id, updates) => {
    yUpdateComponent(id, updates)
  },

  removeComponent: (id) => {
    yRemoveComponent(id)
    set((state) => ({
      selectedComponentId:
        state.selectedComponentId === id ? null : state.selectedComponentId,
    }))
  },

  selectComponent: (id) =>
    set({
      selectedComponentId: id,
    }),

  addDataSource: (source) =>
    set((state) => ({
      dataSources: [...state.dataSources, source],
    })),

  removeDataSource: (id) =>
    set((state) => ({
      dataSources: state.dataSources.filter((source) => source.id !== id),
    })),

  clearCanvas: () => {
    yClearComponents()
    set({
      selectedComponentId: null,
    })
  },
}))
