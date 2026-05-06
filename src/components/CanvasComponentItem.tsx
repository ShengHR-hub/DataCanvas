import { memo } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area } from 'recharts'
import { useCanvasStore } from '../store/canvasStore'
import { useYMapValue, setLocalSelection, useComponentCollaborators } from '../store/yjsStore'
import './Canvas.css'

const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4']

const TYPE_LABELS: Record<string, string> = {
  'line-chart': '折线图',
  'bar-chart': '柱状图',
  'pie-chart': '饼图',
  'area-chart': '面积图',
}

// 图表渲染器 —— 纯展示，无状态依赖
function ChartRenderer({ type, xField, yField, data }: {
  type: string
  xField: string
  yField: string
  data: any[]
}) {
  switch (type) {
    case 'line-chart':
      return (
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey={xField} stroke="#94a3b8" fontSize={12} />
            <YAxis stroke="#94a3b8" fontSize={12} />
            <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '6px' }} />
            <Legend />
            <Line type="monotone" dataKey={yField} stroke="#6366f1" strokeWidth={2} dot={{ fill: '#6366f1' }} />
          </LineChart>
        </ResponsiveContainer>
      )
    case 'bar-chart':
      return (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey={xField} stroke="#94a3b8" fontSize={12} />
            <YAxis stroke="#94a3b8" fontSize={12} />
            <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '6px' }} />
            <Legend />
            <Bar dataKey={yField} fill="#6366f1" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )
    case 'pie-chart':
      return (
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} cx="50%" cy="50%" innerRadius={40} outerRadius={80}
              fill="#8884d8" dataKey={yField} nameKey={xField}
              label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
            >
              {data.map((_, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '6px' }} />
          </PieChart>
        </ResponsiveContainer>
      )
    case 'area-chart':
      return (
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey={xField} stroke="#94a3b8" fontSize={12} />
            <YAxis stroke="#94a3b8" fontSize={12} />
            <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '6px' }} />
            <Legend />
            <Area type="monotone" dataKey={yField} stroke="#6366f1" fill="#6366f1" fillOpacity={0.3} />
          </AreaChart>
        </ResponsiveContainer>
      )
    default:
      return <div>未知图表类型</div>
  }
}

interface CanvasComponentItemProps {
  componentId: string
}

/**
 * 单个画布组件 —— 方案 A 架构 + Awareness 协作
 *
 * 性能隔离原理：
 * - useYMapValue(componentId) 直接订阅单个 Y.Map
 * - 拖拽组件 A 时，B/C/D 完全不受影响
 *
 * 协作感知原理：
 * - 点击组件时调用 setLocalSelection 广播选中状态
 * - useComponentCollaborators 获取谁正在看这个组件
 * - 协作者选中时显示彩色边框指示器
 */
export const CanvasComponentItem = memo(function CanvasComponentItem({ componentId }: CanvasComponentItemProps) {
  // 从 Yjs 订阅组件数据
  const component = useYMapValue(componentId)

  // 本地状态
  const isSelected = useCanvasStore((state) => state.selectedComponentId === componentId)
  const dataSources = useCanvasStore((state) => state.dataSources)
  const selectComponent = useCanvasStore((state) => state.selectComponent)

  // 协作状态：谁正在选中这个组件
  const collaborators = useComponentCollaborators(componentId)

  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `canvas-component-${componentId}`,
    data: { source: 'canvas', componentId },
  })

  if (!component) return null

  const xField = component.xField || 'name'
  const yField = component.yField || 'value'
  const typeLabel = TYPE_LABELS[component.type] || '图表'

  let chartData: any[] = []
  if (component.dataSourceId) {
    const dataSource = dataSources.find((ds) => ds.id === component.dataSourceId)
    if (dataSource) {
      chartData = dataSource.data
    }
  }

  function handleClick(e: React.MouseEvent) {
    e.stopPropagation()
    selectComponent(componentId)
    // 广播选中状态给其他协作者
    setLocalSelection(componentId)
  }

  // 构建边框样式（自己的选中 + 协作者的选中）
  const collaboratorBorder = collaborators.length > 0
    ? `2px solid ${collaborators[0].color}`
    : undefined

  return (
    <div
      ref={setNodeRef}
      className={`canvas-component ${isSelected ? 'selected' : ''} ${isDragging ? 'dragging' : ''}`}
      style={{
        left: component.x,
        top: component.y,
        width: component.width,
        height: component.height,
        // 协作者选中时显示其颜色边框
        ...(collaboratorBorder && !isSelected ? { border: collaboratorBorder } : {}),
      }}
      onClick={handleClick}
      {...attributes}
      {...listeners}
    >
      <div className="component-header">
        <span>{typeLabel}</span>
        <div className="component-header-right">
          {component.dataSourceId && (
            <span className="data-indicator" title="已绑定数据源">●</span>
          )}
          {/* 协作者指示器 */}
          {collaborators.map((c) => (
            <span
              key={c.clientId}
              className="collaborator-dot"
              style={{ background: c.color }}
              title={`协作者 #${c.clientId} 正在编辑`}
            />
          ))}
        </div>
      </div>
      {/* 协作者昵称标签 */}
      {collaborators.map((c) => (
        <div
          key={`label-${c.clientId}`}
          className="collaborator-label"
          style={{ background: c.color }}
        >
          用户 #{c.clientId}
        </div>
      ))}
      <div className="component-content">
        <ChartRenderer
          type={component.type}
          xField={xField}
          yField={yField}
          data={chartData}
        />
      </div>
    </div>
  )
})
