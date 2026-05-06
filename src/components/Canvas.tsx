import { useCallback } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { useCanvasStore } from '../store/canvasStore'
import { useComponentIds, setLocalSelection } from '../store/yjsStore'
import { CanvasComponentItem } from './CanvasComponentItem'
import './Canvas.css'

/**
 * Canvas 画布组件
 *
 * 性能架构：
 * - useComponentIds() 只订阅 Y.Map 的 key 变化（添加/删除）
 * - 拖拽移动不会触发此组件重渲染
 * - 每个 CanvasComponentItem 通过 useYMapValue 单独订阅自己的 Y.Map
 *
 * 协作架构：
 * - 点击空白区域清除本地选中 + Awareness 广播
 */
export function Canvas() {
  const componentIds = useComponentIds()
  const selectComponent = useCanvasStore((state) => state.selectComponent)

  const { setNodeRef: setDroppableRef } = useDroppable({
    id: 'canvas',
  })

  const handleCanvasClick = useCallback(() => {
    selectComponent(null)
    // 清除 Awareness 中的选中状态
    setLocalSelection(null)
  }, [selectComponent])

  return (
    <div
      ref={setDroppableRef}
      className="canvas-container"
      id="canvas"
      onClick={handleCanvasClick}
    >
      <div className="canvas-grid">
        {componentIds.length === 0 && (
          <div className="canvas-placeholder">
            <div className="placeholder-icon">◇</div>
            <div className="placeholder-text">从左侧拖入组件开始创建</div>
          </div>
        )}
        {componentIds.map((id) => (
          <CanvasComponentItem key={id} componentId={id} />
        ))}
      </div>
    </div>
  )
}
