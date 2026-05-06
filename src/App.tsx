import { useState, useCallback } from 'react'
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  useSensor,
  useSensors,
  PointerSensor,
  closestCenter,
} from '@dnd-kit/core'
import { v4 as uuidv4 } from 'uuid'
import { Canvas } from './components/Canvas'
import { Header } from './components/Header'
import { ComponentPanel } from './components/ComponentPanel'
import { DataUploader } from './components/DataUploader'
import { PropertyPanel } from './components/PropertyPanel'
import { Auth } from './components/Auth'
import { useCanvasStore } from './store/canvasStore'
import { yGetComponent } from './store/yjsStore'
import { User } from './types'
import './App.css'

type LeftPanelTab = 'components' | 'data'

const TYPE_LABELS: Record<string, string> = {
  'line-chart': '折线图',
  'bar-chart': '柱状图',
  'pie-chart': '饼图',
  'area-chart': '面积图',
}

function App() {
  const [leftTab, setLeftTab] = useState<LeftPanelTab>('components')
  const [user, setUser] = useState<User | null>(null)
  const [activeDragType, setActiveDragType] = useState<string | null>(null)

  const addComponent = useCanvasStore((state) => state.addComponent)
  const updateComponent = useCanvasStore((state) => state.updateComponent)

  const handleAuthChange = useCallback((newUser: User | null) => {
    setUser(newUser)
  }, [])

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  )

  function handleDragStart(event: DragStartEvent) {
    const { active } = event
    const data = active.data.current

    if (data?.source === 'panel') {
      setActiveDragType(data.type as string)
    } else if (data?.source === 'canvas') {
      setActiveDragType('move')
    }
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over, delta } = event
    const data = active.data.current

    if (data?.source === 'panel' && over?.id === 'canvas') {
      const canvasEl = document.getElementById('canvas')
      if (!canvasEl) return

      const canvasRect = canvasEl.getBoundingClientRect()
      const scrollLeft = canvasEl.scrollLeft
      const scrollTop = canvasEl.scrollTop

      const dropX = (event.activatorEvent as PointerEvent).clientX - canvasRect.left + delta.x + scrollLeft
      const dropY = (event.activatorEvent as PointerEvent).clientY - canvasRect.top + delta.y + scrollTop

      addComponent({
        id: uuidv4(),
        type: data.type as any,
        x: Math.max(0, dropX),
        y: Math.max(0, dropY),
        width: 400,
        height: 300,
      })
    } else if (data?.source === 'canvas') {
      const componentId = data.componentId as string
      const comp = yGetComponent(componentId)

      if (comp) {
        updateComponent(componentId, {
          x: Math.max(0, comp.x + delta.x),
          y: Math.max(0, comp.y + delta.y),
        })
      }
    }

    setActiveDragType(null)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="app">
        <Header user={user} />
        <div className="main-container">
          <div className="left-panel">
            <div className="tab-bar">
              <button
                className={`tab-btn ${leftTab === 'components' ? 'active' : ''}`}
                onClick={() => setLeftTab('components')}
              >
                组件
              </button>
              <button
                className={`tab-btn ${leftTab === 'data' ? 'active' : ''}`}
                onClick={() => setLeftTab('data')}
              >
                数据
              </button>
            </div>
            <div className="tab-content">
              {leftTab === 'components' && <ComponentPanel />}
              {leftTab === 'data' && <DataUploader />}
            </div>
            <div className="auth-section">
              <Auth onAuthChange={handleAuthChange} />
            </div>
          </div>
          <Canvas />
          <PropertyPanel />
        </div>
      </div>
      <DragOverlay>
        {activeDragType && activeDragType !== 'move' ? (
          <div className="drag-overlay">
            {TYPE_LABELS[activeDragType] || '图表'}
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  )
}

export default App
