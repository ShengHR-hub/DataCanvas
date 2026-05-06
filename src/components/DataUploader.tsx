import { useRef, useState } from 'react'
import Papa from 'papaparse'
import { v4 as uuidv4 } from 'uuid'
import { useCanvasStore } from '../store/canvasStore'
import { DataSource } from '../types'
import './DataUploader.css'

export function DataUploader() {
  const { dataSources, addDataSource, removeDataSource } = useCanvasStore()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)

  function handleFileUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    setIsUploading(true)

    Papa.parse(file, {
      header: true,
      dynamicTyping: true,
      complete: (results) => {
        const dataSource: DataSource = {
          id: uuidv4(),
          name: file.name,
          type: 'csv',
          data: results.data as any[],
          columns: results.meta.fields || [],
          createdAt: new Date(),
        }

        addDataSource(dataSource)
        setIsUploading(false)

        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
      },
      error: (error) => {
        console.error('CSV解析错误:', error)
        setIsUploading(false)
      },
    })
  }

  return (
    <div className="data-uploader">
      <div className="uploader-header">
        <h3 className="uploader-title">数据源管理</h3>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv"
          onChange={handleFileUpload}
          style={{ display: 'none' }}
        />
        <button
          className="upload-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
        >
          {isUploading ? '上传中...' : '+ 上传CSV'}
        </button>
      </div>

      <div className="data-source-list">
        {dataSources.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📁</div>
            <div className="empty-text">暂无数据源</div>
            <div className="empty-hint">上传CSV文件开始使用</div>
          </div>
        ) : (
          dataSources.map((source) => (
            <div key={source.id} className="data-source-item">
              <div className="source-info">
                <div className="source-icon">📊</div>
                <div className="source-details">
                  <div className="source-name">{source.name}</div>
                  <div className="source-meta">
                    {source.data.length} 行 • {source.columns?.length || 0} 列
                  </div>
                </div>
              </div>
              <button
                className="delete-btn"
                onClick={() => removeDataSource(source.id)}
                title="删除数据源"
              >
                ✕
              </button>
            </div>
          ))
        )}
      </div>

      {dataSources.length > 0 && (
        <div className="data-preview">
          <h4>数据预览</h4>
          <div className="preview-table">
            <table>
              <thead>
                <tr>
                  {dataSources[0]?.columns?.slice(0, 5).map((col) => (
                    <th key={col}>{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dataSources[0]?.data.slice(0, 5).map((row, idx) => (
                  <tr key={idx}>
                    {dataSources[0]?.columns?.slice(0, 5).map((col) => (
                      <td key={col}>{String(row[col] ?? '-')}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
