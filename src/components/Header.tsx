import { useState } from 'react'
import { useCanvasStore } from '../store/canvasStore'
import { yGetAllComponents, enablePersistence, provider, useSyncStatus, type SyncStatus } from '../store/yjsStore'
import { createAnonymousDashboard } from '../lib/dashboard'
import { DashboardManager } from './DashboardManager'
import { User } from '../types'
import './Header.css'

interface HeaderProps {
  user: User | null
}

export function Header({ user: _user }: HeaderProps) {
  const currentDashboard = useCanvasStore((state) => state.currentDashboard)
  const dataSources = useCanvasStore((state) => state.dataSources)
  const [isManagerOpen, setIsManagerOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [dashboardTitle, setDashboardTitle] = useState(currentDashboard?.title || '未命名仪表盘')
  const syncStatus = useSyncStatus()

  const SYNC_LABELS: Record<SyncStatus, { dot: string; label: string }> = {
    synced:  { dot: '🟢', label: '已同步' },
    saving:  { dot: ' ', label: '云端保存中...' },
    offline: { dot: '🔴', label: '离线' },
    error:   { dot: ' ', label: '同步异常' },
  }

  async function handleSave() {
    setIsSaving(true)
    try {
      // 如果已有仪表盘 ID，说明已启用了持久化，直接跳过
      if (currentDashboard?.id) {
        console.log('ℹ️ 仪表盘已保存，持久化进行中')
        setIsSaving(false)
        return
      }

      // 匿名插入新记录，拿到自动生成的 ID
      const newId = await createAnonymousDashboard(dashboardTitle)
      console.log('  仪表盘已创建，ID:', newId)

      // 更新本地状态
      const components = yGetAllComponents()
      useCanvasStore.getState().setDashboard({
        id: newId,
        title: dashboardTitle,
        components,
        dataSources,
        createdAt: new Date(),
        updatedAt: new Date(),
      })

      // 启用 Yjs 持久化 + 连接 WebSocket
      enablePersistence(newId)
      provider.connect()

      console.log('  持久化已启用，Leader Election 生效中')
    } catch (error) {
      console.error('保存失败:', error)
      alert('保存失败，请重试')
    }
    setIsSaving(false)
  }

  return (
    <>
      <header className="header">
        <div className="header-left">
          <h1 className="logo">
            <span className="logo-icon">◈</span>
            DataCanvas
          </h1>
          <input
            className="dashboard-title-input"
            value={dashboardTitle}
            onChange={(e) => setDashboardTitle(e.target.value)}
            placeholder="仪表盘标题"
          />
        </div>
        <div className="header-center">
          <button
            className="btn btn-ghost"
            onClick={() => setIsManagerOpen(true)}
          >
            我的仪表盘
          </button>
        </div>
        <div className="header-right">
          <div className={`sync-status sync-${syncStatus}`}>
            <span className="sync-dot">{SYNC_LABELS[syncStatus].dot}</span>
            <span className="sync-label">{SYNC_LABELS[syncStatus].label}</span>
          </div>
          <button
            className="btn btn-secondary"
            onClick={handleSave}
            disabled={isSaving || !!currentDashboard?.id}
          >
            {currentDashboard?.id ? '已保存' : isSaving ? '保存中...' : '保存'}
          </button>
        </div>
      </header>

      <DashboardManager
        isOpen={isManagerOpen}
        onClose={() => setIsManagerOpen(false)}
      />
    </>
  )
}
