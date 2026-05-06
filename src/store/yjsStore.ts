import * as Y from 'yjs'
import { WebsocketProvider } from 'y-websocket'
import { useSyncExternalStore, useRef, useCallback, useEffect, useState } from 'react'
import { ChartComponent } from '../types'
import { supabase } from '../lib/supabase'

// ============================================================
// Yjs 全局单例
// ============================================================

export const yDoc = new Y.Doc()

// 组件数据：key = componentId, value = Y.Map of component properties
export const yComponents = yDoc.getMap<Y.Map<any>>('components')

// ============================================================
// WebSocket 网络层
// ============================================================

const WS_URL = 'ws://localhost:1235'
const ROOM_NAME = 'data-canvas-collab-room-2024-unique'

export const provider = new WebsocketProvider(
  WS_URL,
  ROOM_NAME,
  yDoc,
  { connect: false }
)

// 网络状态监控
provider.on('status', (event: { status: string }) => {
  console.log('🟢 Yjs WS 状态:', event.status)
})

// 连接状态监听
export function useConnectionStatus(): 'connected' | 'disconnected' | 'connecting' {
  const [status, setStatus] = useState<'connected' | 'disconnected' | 'connecting'>('connecting')

  useEffect(() => {
    const handler = (event: { status: string }) => {
      setStatus(event.status as any)
    }
    provider.on('status', handler)
    setStatus(provider.wsconnected ? 'connected' : 'disconnected')
    return () => provider.off('status', handler)
  }, [])

  return status
}

// ============================================================
// Awareness 感知层（协作光标/选中状态）
// ============================================================

const awareness = provider.awareness

/** 更新当前用户的选中组件，广播给其他协作者 */
export function setLocalSelection(componentId: string | null) {
  awareness.setLocalStateField('selectedComponentId', componentId)
}

/** 协作者信息 */
export interface Collaborator {
  clientId: number
  selectedComponentId: string | null
  color: string
}

// 预定义协作者颜色
const COLLABORATOR_COLORS = [
  '#ef4444', '#f59e0b', '#10b981', '#06b6d4',
  '#8b5cf6', '#ec4899', '#f97316', '#14b8a6',
]

/** 获取随机颜色（基于 clientId） */
function getColorForClient(clientId: number): string {
  return COLLABORATOR_COLORS[clientId % COLLABORATOR_COLORS.length]
}

/**
 * 订阅协作者状态
 * 返回其他在线用户的选中状态列表（不含自己）
 * 使用 useSyncExternalStore + 引用缓存，避免无意义重渲染
 */
export function useCollaborators(): Collaborator[] {
  const cacheRef = useRef<Collaborator[]>([])

  const subscribe = useCallback((callback: () => void) => {
    awareness.on('change', callback)
    return () => { awareness.off('change', callback) }
  }, [])

  const getSnapshot = useCallback(() => {
    const states = awareness.getStates()
    const localClientId = awareness.clientID
    const result: Collaborator[] = []

    states.forEach((state, clientId) => {
      if (clientId === localClientId) return
      if (!state) return

      result.push({
        clientId,
        selectedComponentId: state.selectedComponentId ?? null,
        color: getColorForClient(clientId),
      })
    })

    // 引用缓存：只有当实际内容变化时才返回新引用
    if (!collaboratorsEqual(cacheRef.current, result)) {
      cacheRef.current = result
    }
    return cacheRef.current
  }, [])

  return useSyncExternalStore(subscribe, getSnapshot)
}

/** 获取指定组件被哪些协作者选中
 *  关键：只有当选中「当前组件」的协作者发生增减时，才触发该组件重渲染
 */
export function useComponentCollaborators(componentId: string): Collaborator[] {
  const cacheRef = useRef<Collaborator[]>([])

  const subscribe = useCallback((callback: () => void) => {
    awareness.on('change', callback)
    return () => { awareness.off('change', callback) }
  }, [])

  const getSnapshot = useCallback(() => {
    const states = awareness.getStates()
    const localClientId = awareness.clientID
    const result: Collaborator[] = []

    states.forEach((state, clientId) => {
      if (clientId === localClientId) return
      if (!state || state.selectedComponentId !== componentId) return

      result.push({
        clientId,
        selectedComponentId: state.selectedComponentId,
        color: getColorForClient(clientId),
      })
    })

    // 引用缓存：只有当实际内容变化时才返回新引用
    if (!collaboratorsEqual(cacheRef.current, result)) {
      cacheRef.current = result
    }
    return cacheRef.current
  }, [componentId])

  return useSyncExternalStore(subscribe, getSnapshot)
}

/** 协作者数组浅比较：逐项比较 clientId + selectedComponentId + color */
function collaboratorsEqual(a: Collaborator[], b: Collaborator[]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i].clientId !== b[i].clientId ||
        a[i].selectedComponentId !== b[i].selectedComponentId ||
        a[i].color !== b[i].color) {
      return false
    }
  }
  return true
}

// ============================================================
// 序列化工具
// ============================================================

/** 将单个 Y.Map 反序列化为 ChartComponent */
function yMapToComponent(yMap: Y.Map<any>): ChartComponent {
  return {
    id: yMap.get('id'),
    type: yMap.get('type'),
    x: yMap.get('x') ?? 0,
    y: yMap.get('y') ?? 0,
    width: yMap.get('width') ?? 400,
    height: yMap.get('height') ?? 300,
    dataSourceId: yMap.get('dataSourceId'),
    xField: yMap.get('xField'),
    yField: yMap.get('yField'),
    props: yMap.get('props'),
  }
}

/** 将 ChartComponent 的属性写入一个 Y.Map */
function componentToYMap(comp: ChartComponent): Y.Map<any> {
  const yMap = new Y.Map<any>()
  yDoc.transact(() => {
    yMap.set('id', comp.id)
    yMap.set('type', comp.type)
    yMap.set('x', comp.x)
    yMap.set('y', comp.y)
    yMap.set('width', comp.width)
    yMap.set('height', comp.height)
    if (comp.dataSourceId) yMap.set('dataSourceId', comp.dataSourceId)
    if (comp.xField) yMap.set('xField', comp.xField)
    if (comp.yField) yMap.set('yField', comp.yField)
    if (comp.props) yMap.set('props', comp.props)
  })
  return yMap
}

// ============================================================
// 浅比较工具
// ============================================================

function shallowEqual(a: ChartComponent | null, b: ChartComponent | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return (
    a.id === b.id &&
    a.type === b.type &&
    a.x === b.x &&
    a.y === b.y &&
    a.width === b.width &&
    a.height === b.height &&
    a.dataSourceId === b.dataSourceId &&
    a.xField === b.xField &&
    a.yField === b.yField &&
    JSON.stringify(a.props) === JSON.stringify(b.props)
  )
}

function arrayEqual(a: string[], b: string[]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
  }
  return true
}

// ============================================================
// Hooks —— 带缓存的细粒度订阅
// ============================================================

/**
 * 订阅组件 ID 列表
 * 只有当组件被 添加/删除 时才会触发重渲染
 * 拖拽移动不会触发
 */
export function useComponentIds(): string[] {
  const cacheRef = useRef<string[]>([])
  const keysRef = useRef<string[]>([])

  const subscribe = useCallback((callback: () => void) => {
    const observer = (_events: Y.YMapEvent<Y.Map<any>>, _txn: Y.Transaction) => {
      callback()
    }
    yComponents.observe(observer)
    return () => yComponents.unobserve(observer)
  }, [])

  const getSnapshot = useCallback(() => {
    const newKeys = Array.from(yComponents.keys())
    if (!arrayEqual(keysRef.current, newKeys)) {
      keysRef.current = newKeys
      cacheRef.current = newKeys
    }
    return cacheRef.current
  }, [])

  return useSyncExternalStore(subscribe, getSnapshot)
}

/**
 * 订阅单个组件的 Y.Map 数据
 * 只有当 这个特定组件 的属性变化时才会触发重渲染
 */
export function useYMapValue(componentId: string): ChartComponent | null {
  const cacheRef = useRef<ChartComponent | null>(null)

  const subscribe = useCallback((callback: () => void) => {
    const yMap = yComponents.get(componentId)
    if (!yMap) return () => {}

    const observer = (_events: Y.YMapEvent<any>, _txn: Y.Transaction) => {
      callback()
    }
    yMap.observe(observer)
    return () => yMap.unobserve(observer)
  }, [componentId])

  const getSnapshot = useCallback(() => {
    const yMap = yComponents.get(componentId)
    if (!yMap) {
      if (cacheRef.current !== null) {
        cacheRef.current = null
      }
      return cacheRef.current
    }

    const newValue = yMapToComponent(yMap)
    if (!shallowEqual(cacheRef.current, newValue)) {
      cacheRef.current = newValue
    }
    return cacheRef.current
  }, [componentId])

  return useSyncExternalStore(subscribe, getSnapshot)
}

// ============================================================
// 同步读取 (非响应式，用于拖拽计算、保存等场景)
// ============================================================

/** 同步读取单个组件 */
export function yGetComponent(id: string) {
  const yMap = yComponents.get(id)
  if (!yMap) return null
  return yMapToComponent(yMap)
}

/** 同步读取所有组件 */
export function yGetAllComponents() {
  const result: any[] = []
  yComponents.forEach((yMap) => {
    result.push(yMapToComponent(yMap))
  })
  return result
}

// ============================================================
// Write-Path: 对外暴露的修改方法 (直接操作 Yjs)
// ============================================================

/** 添加组件到 Yjs */
export function yAddComponent(comp: ChartComponent) {
  const yMap = componentToYMap(comp)
  yComponents.set(comp.id, yMap)
}

/** 更新 Yjs 中的组件属性 */
export function yUpdateComponent(id: string, updates: Partial<ChartComponent>) {
  const yMap = yComponents.get(id)
  if (!yMap) return

  yDoc.transact(() => {
    Object.entries(updates).forEach(([key, value]) => {
      if (value !== undefined) {
        yMap.set(key, value)
      }
    })
  })
}

/** 从 Yjs 中删除组件 */
export function yRemoveComponent(id: string) {
  yComponents.delete(id)
}

/** 清空所有组件 */
export function yClearComponents() {
  yComponents.clear()
}

/** 从 JSON 数组批量加载到 Yjs (用于仪表盘加载) */
export function yLoadComponents(components: ChartComponent[]) {
  yDoc.transact(() => {
    yComponents.clear()
    components.forEach((comp) => {
      const yMap = componentToYMap(comp)
      yComponents.set(comp.id, yMap)
    })
  })
}

// ============================================================
// Leader Election (基于 Awareness 协议)
// ============================================================

let isLeader = false
const leaderListeners = new Set<(leader: boolean) => void>()

/** 判断当前客户端是否是 Leader */
export function getIsLeader() {
  return isLeader
}

/** 订阅 Leader 状态变化 */
export function onLeaderChange(cb: (leader: boolean) => void) {
  leaderListeners.add(cb)
  return () => leaderListeners.delete(cb)
}

function reelectLeader() {
  const states = awareness.getStates()
  const localClientId = awareness.clientID
  let minClientId = Infinity

  states.forEach((_state, clientId) => {
    if (clientId < minClientId) minClientId = clientId
  })

  const newIsLeader = localClientId === minClientId
  if (newIsLeader !== isLeader) {
    isLeader = newIsLeader
    console.log(isLeader ? '  当前客户端成为 Leader' : '  当前客户端不再是 Leader')
    leaderListeners.forEach(cb => cb(isLeader))
  }
}

// Awareness 变化时重新选举 (有人加入/离开)
awareness.on('change', reelectLeader)
// 初始选举
reelectLeader()

// ============================================================
// 防抖持久化 (只有 Leader 执行)
// ============================================================

const DEBOUNCE_MS = 5000    // 5 秒防抖
const MAX_WAIT_MS = 30000   // 最长 30 秒必须保存一次

let debounceTimer: ReturnType<typeof setTimeout> | null = null
let lastSaveTime = 0
let pendingDashboardId: string | null = null

/** 设置当前仪表盘 ID，启用持久化 */
export function enablePersistence(dashboardId: string) {
  pendingDashboardId = dashboardId
}

/** 停止持久化 */
export function disablePersistence() {
  pendingDashboardId = null
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
}

function scheduleSave() {
  if (!isLeader || !pendingDashboardId) return

  const now = Date.now()
  const elapsed = now - lastSaveTime

  if (debounceTimer) clearTimeout(debounceTimer)

  // 距离上次保存超过 MAX_WAIT_MS，立即保存
  if (elapsed >= MAX_WAIT_MS) {
    performSave()
    return
  }

  // 否则防抖等待
  debounceTimer = setTimeout(performSave, DEBOUNCE_MS)
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 8192
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

async function performSave() {
  if (!pendingDashboardId) return

  debounceTimer = null
  setSyncStatus('saving')

  const update = Y.encodeStateAsUpdate(yDoc)
  const base64 = uint8ArrayToBase64(update)

  try {
    const { error } = await supabase
      .from('dashboards')
      .update({ yjs_state: base64, updated_at: new Date().toISOString() })
      .eq('id', pendingDashboardId)

    if (error) {
      console.error('  Yjs 状态保存失败:', error)
      setSyncStatus('error')
      return
    }
    lastSaveTime = Date.now()
    setSyncStatus(provider.wsconnected ? 'synced' : 'offline')
    console.log('✅ Yjs 数据已防抖同步至 Supabase', new Date().toLocaleTimeString())
  } catch (err) {
    console.error('  Yjs 状态保存异常:', err)
    setSyncStatus('error')
  }
}

// ============================================================
// 同步状态追踪 (供 UI 呼吸灯使用)
// ============================================================

export type SyncStatus = 'synced' | 'saving' | 'offline' | 'error'

let syncStatus: SyncStatus = 'offline'
const syncStatusListeners = new Set<(s: SyncStatus) => void>()

function setSyncStatus(s: SyncStatus) {
  if (s === syncStatus) return
  syncStatus = s
  syncStatusListeners.forEach(cb => cb(s))
}

export function useSyncStatus(): SyncStatus {
  const [status, setStatus] = useState<SyncStatus>(syncStatus)

  useEffect(() => {
    const cb = (s: SyncStatus) => setStatus(s)
    syncStatusListeners.add(cb)
    return () => { syncStatusListeners.delete(cb) }
  }, [])

  return status
}

// 监听 WebSocket 连接状态 → 映射到同步状态
provider.on('status', (event: { status: string }) => {
  if (event.status === 'connected') {
    setSyncStatus('synced')
  } else if (event.status === 'disconnected') {
    setSyncStatus('offline')
  }
})

// Leader 监听所有文档更新（本地 + 远端），作为房间的代理网关进行全量保存
yDoc.on('update', (_update: Uint8Array, _origin: any) => {
  scheduleSave()
})

// ============================================================
// Yjs 状态加载 (Hydration)
// ============================================================

/** 从 Supabase 加载 Yjs 状态并恢复文档 */
export async function loadYjsState(dashboardId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('dashboards')
    .select('yjs_state')
    .eq('id', dashboardId)
    .single()

  if (error || !data?.yjs_state) {
    console.log('ℹ️ 无 Yjs 状态，将使用 JSON 降级加载')
    return false
  }

  const binary = base64ToUint8Array(data.yjs_state)
  Y.applyUpdate(yDoc, binary)
  console.log('  Yjs 状态已从 Supabase 恢复')
  return true
}
