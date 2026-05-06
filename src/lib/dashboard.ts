import { supabase } from './supabase'
import { Dashboard } from '../types'

// 匿名创建仪表盘（无需登录，RLS 已关闭）
export async function createAnonymousDashboard(title: string): Promise<string> {
  const { data, error } = await supabase
    .from('dashboards')
    .insert({
      name: title,
      content: { components: [], dataSources: [] },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select('id')
    .single()

  if (error) throw error
  return data.id
}

// 保存仪表盘
export async function saveDashboard(dashboard: Omit<Dashboard, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('用户未登录')

  const dashboardData = {
    owner_id: user.id,
    name: dashboard.title,
    content: {
      components: dashboard.components,
      dataSources: dashboard.dataSources,
    },
    updated_at: new Date().toISOString(),
  }

  if (dashboard.id) {
    // 更新现有仪表盘
    const { data, error } = await supabase
      .from('dashboards')
      .update(dashboardData)
      .eq('id', dashboard.id)
      .select()
      .single()

    if (error) throw error
    return data
  } else {
    // 创建新仪表盘
    const { data, error } = await supabase
      .from('dashboards')
      .insert({
        ...dashboardData,
        created_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (error) throw error
    return data
  }
}

// 加载仪表盘列表（匿名模式下加载所有，RLS 已关闭）
export async function loadDashboards(): Promise<Dashboard[]> {
  const { data: { user } } = await supabase.auth.getUser()

  let query = supabase
    .from('dashboards')
    .select('*')
    .order('updated_at', { ascending: false })

  // 有登录用户时只加载自己的，否则加载所有（RLS 已关闭）
  if (user) {
    query = query.eq('owner_id', user.id)
  }

  const { data, error } = await query

  if (error) throw error

  return (data || []).map((item) => ({
    id: item.id,
    title: item.name,
    components: item.content?.components || [],
    dataSources: item.content?.dataSources || [],
    createdAt: new Date(item.created_at),
    updatedAt: new Date(item.updated_at),
  }))
}

// 加载单个仪表盘
export async function loadDashboard(id: string): Promise<Dashboard | null> {
  const { data, error } = await supabase
    .from('dashboards')
    .select('*')
    .eq('id', id)
    .single()

  if (error) throw error
  if (!data) return null

  return {
    id: data.id,
    title: data.name,
    components: data.content?.components || [],
    dataSources: data.content?.dataSources || [],
    createdAt: new Date(data.created_at),
    updatedAt: new Date(data.updated_at),
  }
}

// 删除仪表盘
export async function deleteDashboard(id: string) {
  const { error } = await supabase
    .from('dashboards')
    .delete()
    .eq('id', id)

  if (error) throw error
}
