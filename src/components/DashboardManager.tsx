import { useState, useEffect } from 'react'
import { useCanvasStore } from '../store/canvasStore'
import { loadDashboards, loadDashboard, deleteDashboard } from '../lib/dashboard'
import { loadYjsState, enablePersistence, disablePersistence, provider, yLoadComponents } from '../store/yjsStore'
import { Dashboard } from '../types'
import './DashboardManager.css'

interface DashboardManagerProps {
  isOpen: boolean
  onClose: () => void
}

export function DashboardManager({ isOpen, onClose }: DashboardManagerProps) {
  const { setDashboard, clearCanvas } = useCanvasStore()
  const [dashboards, setDashboards] = useState<Dashboard[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (isOpen) {
      loadDashboardList()
    }
  }, [isOpen])

  async function loadDashboardList() {
    setLoading(true)
    try {
      const list = await loadDashboards()
      setDashboards(list)
    } catch (error) {
      console.error('加载仪表盘列表失败:', error)
    }
    setLoading(false)
  }

  async function handleLoadDashboard(id: string) {
    try {
      const dashboard = await loadDashboard(id)
      if (dashboard) {
        // 1. 先尝试从 Supabase 恢复 Yjs 二进制状态
        const hasYjsState = await loadYjsState(id)

        // 2. 若无 Yjs 状态，用 JSON content 降级填充
        if (!hasYjsState && dashboard.components.length > 0) {
          yLoadComponents(dashboard.components)
        }

        // 3. 更新 Zustand 本地状态（currentDashboard, dataSources）
        setDashboard(dashboard)

        // 4. 启用持久化 + 连接 WebSocket 协作
        enablePersistence(id)
        provider.connect()

        onClose()
      }
    } catch (error) {
      console.error('加载仪表盘失败:', error)
    }
  }

  async function handleDeleteDashboard(id: string) {
    if (confirm('确定要删除这个仪表盘吗？')) {
      try {
        await deleteDashboard(id)
        setDashboards((prev) => prev.filter((d) => d.id !== id))
      } catch (error) {
        console.error('删除仪表盘失败:', error)
      }
    }
  }

  function handleNewDashboard() {
    disablePersistence()
    clearCanvas()
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="dashboard-manager-overlay" onClick={onClose}>
      <div className="dashboard-manager" onClick={(e) => e.stopPropagation()}>
        <div className="manager-header">
          <h2>仪表盘管理</h2>
          <button className="close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="manager-actions">
          <button className="new-dashboard-btn" onClick={handleNewDashboard}>
            + 新建仪表盘
          </button>
        </div>

        <div className="dashboard-list">
          {loading ? (
            <div className="loading-state">
              <div className="spinner"></div>
              <span>加载中...</span>
            </div>
          ) : dashboards.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">◇</div>
              <div className="empty-text">暂无仪表盘</div>
              <div className="empty-hint">创建你的第一个仪表盘</div>
            </div>
          ) : (
            dashboards.map((dashboard) => (
              <div key={dashboard.id} className="dashboard-item">
                <div className="dashboard-info">
                  <div className="dashboard-title">{dashboard.title}</div>
                  <div className="dashboard-meta">
                    {dashboard.components.length} 个组件 • {dashboard.dataSources.length} 个数据源
                  </div>
                  <div className="dashboard-date">
                    更新于 {dashboard.updatedAt.toLocaleDateString('zh-CN')}
                  </div>
                </div>
                <div className="dashboard-actions">
                  <button
                    className="load-btn"
                    onClick={() => handleLoadDashboard(dashboard.id)}
                  >
                    打开
                  </button>
                  <button
                    className="delete-btn"
                    onClick={() => handleDeleteDashboard(dashboard.id)}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
