import { useCanvasStore } from '../store/canvasStore'
import { useYMapValue } from '../store/yjsStore'
import './PropertyPanel.css'

export function PropertyPanel() {
  const selectedComponentId = useCanvasStore((state) => state.selectedComponentId)
  const dataSources = useCanvasStore((state) => state.dataSources)
  const updateComponent = useCanvasStore((state) => state.updateComponent)
  const removeComponent = useCanvasStore((state) => state.removeComponent)

  // 直接从 Yjs 订阅选中组件的数据
  const selectedComponent = useYMapValue(selectedComponentId || '')

  function handleDataSourceChange(e: React.ChangeEvent<HTMLSelectElement>) {
    if (!selectedComponentId) return
    const dataSourceId = e.target.value || undefined
    updateComponent(selectedComponentId, { dataSourceId, xField: undefined, yField: undefined })
  }

  function handleFieldChange(field: 'xField' | 'yField', value: string) {
    if (!selectedComponentId) return
    updateComponent(selectedComponentId, { [field]: value || undefined })
  }

  function handleSizeChange(field: 'width' | 'height', value: string) {
    if (!selectedComponentId) return
    const numValue = parseInt(value) || 0
    if (numValue > 0) {
      updateComponent(selectedComponentId, { [field]: numValue })
    }
  }

  if (!selectedComponent) {
    return (
      <aside className="property-panel">
        <div className="empty-selection">
          <div className="empty-icon">◇</div>
          <div className="empty-text">选择一个组件</div>
          <div className="empty-hint">点击画布上的组件查看属性</div>
        </div>
      </aside>
    )
  }

  const selectedDataSource = dataSources.find(ds => ds.id === selectedComponent.dataSourceId)

  return (
    <aside className="property-panel">
      <div className="panel-header">
        <h3>组件属性</h3>
        <button
          className="delete-component-btn"
          onClick={() => removeComponent(selectedComponent.id)}
          title="删除组件"
        >
          删除
        </button>
      </div>

      <div className="property-section">
        <label className="property-label">数据源</label>
        <select
          className="property-select"
          value={selectedComponent.dataSourceId || ''}
          onChange={handleDataSourceChange}
        >
          <option value="">选择数据源</option>
          {dataSources.map((source) => (
            <option key={source.id} value={source.id}>
              {source.name}
            </option>
          ))}
        </select>
      </div>

      {selectedDataSource && (
        <>
          <div className="property-section">
            <label className="property-label">X轴字段</label>
            <select
              className="property-select"
              value={selectedComponent.xField || ''}
              onChange={(e) => handleFieldChange('xField', e.target.value)}
            >
              <option value="">选择字段</option>
              {selectedDataSource.columns?.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </div>

          <div className="property-section">
            <label className="property-label">Y轴字段</label>
            <select
              className="property-select"
              value={selectedComponent.yField || ''}
              onChange={(e) => handleFieldChange('yField', e.target.value)}
            >
              <option value="">选择字段</option>
              {selectedDataSource.columns?.map((col) => (
                <option key={col} value={col}>
                  {col}
                </option>
              ))}
            </select>
          </div>
        </>
      )}

      <div className="property-section">
        <label className="property-label">尺寸</label>
        <div className="size-inputs">
          <div className="size-input-group">
            <span>宽</span>
            <input
              type="number"
              value={selectedComponent.width}
              onChange={(e) => handleSizeChange('width', e.target.value)}
              min="100"
              max="1000"
            />
          </div>
          <div className="size-input-group">
            <span>高</span>
            <input
              type="number"
              value={selectedComponent.height}
              onChange={(e) => handleSizeChange('height', e.target.value)}
              min="100"
              max="1000"
            />
          </div>
        </div>
      </div>

      <div className="property-section">
        <label className="property-label">位置</label>
        <div className="size-inputs">
          <div className="size-input-group">
            <span>X</span>
            <input
              type="number"
              value={Math.round(selectedComponent.x)}
              onChange={(e) => updateComponent(selectedComponent.id, { x: parseInt(e.target.value) || 0 })}
            />
          </div>
          <div className="size-input-group">
            <span>Y</span>
            <input
              type="number"
              value={Math.round(selectedComponent.y)}
              onChange={(e) => updateComponent(selectedComponent.id, { y: parseInt(e.target.value) || 0 })}
            />
          </div>
        </div>
      </div>

      <div className="property-section">
        <label className="property-label">组件信息</label>
        <div className="info-list">
          <div className="info-item">
            <span>类型</span>
            <span>{selectedComponent.type}</span>
          </div>
          <div className="info-item">
            <span>ID</span>
            <span className="info-id">{selectedComponent.id.slice(0, 8)}...</span>
          </div>
        </div>
      </div>
    </aside>
  )
}
