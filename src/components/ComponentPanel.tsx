import { useDraggable } from '@dnd-kit/core'
import './ComponentPanel.css'

interface DraggableComponentProps {
  id: string
  type: string
  label: string
  icon: string
}

function DraggableComponent({ id, type, label, icon }: DraggableComponentProps) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id,
    data: { type, source: 'panel' },
  })

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        opacity: isDragging ? 0.5 : 1,
      }
    : undefined

  return (
    <div
      ref={setNodeRef}
      className="component-item"
      style={style}
      {...listeners}
      {...attributes}
    >
      <span className="component-icon">{icon}</span>
      <span className="component-label">{label}</span>
    </div>
  )
}

const components: DraggableComponentProps[] = [
  { id: 'line-chart', type: 'line-chart', label: '折线图', icon: '📈' },
  { id: 'bar-chart', type: 'bar-chart', label: '柱状图', icon: '📊' },
  { id: 'pie-chart', type: 'pie-chart', label: '饼图', icon: '🥧' },
  { id: 'area-chart', type: 'area-chart', label: '面积图', icon: '📉' },
]

export function ComponentPanel() {
  return (
    <div className="component-panel">
      <h3 className="panel-title">图表组件</h3>
      <div className="component-list">
        {components.map((comp) => (
          <DraggableComponent key={comp.id} {...comp} />
        ))}
      </div>

      <h3 className="panel-title" style={{ marginTop: '24px' }}>使用说明</h3>
      <div className="usage-tips">
        <p>1. 拖拽组件到画布</p>
        <p>2. 上传CSV数据源</p>
        <p>3. 选择组件绑定数据</p>
        <p>4. 配置X/Y轴字段</p>
      </div>
    </div>
  )
}
