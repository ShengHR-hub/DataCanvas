export interface DataSource {
  id: string
  name: string
  type: 'csv' | 'json' | 'api'
  data: any[]
  columns?: string[]
  createdAt: Date
}

export interface ChartComponent {
  id: string
  type: 'line-chart' | 'bar-chart' | 'pie-chart' | 'area-chart'
  x: number
  y: number
  width: number
  height: number
  dataSourceId?: string
  xField?: string
  yField?: string
  props?: Record<string, any>
}

export interface Dashboard {
  id: string
  title: string
  components: ChartComponent[]
  dataSources: DataSource[]
  createdAt: Date
  updatedAt: Date
}

export interface User {
  id: string
  email: string
  displayName?: string
  avatarUrl?: string
}
