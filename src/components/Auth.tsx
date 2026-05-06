import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { User } from '../types'
import './Auth.css'

interface AuthProps {
  onAuthChange: (user: User | null) => void
}

export function Auth({ onAuthChange }: AuthProps) {
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<User | null>(null)

  useEffect(() => {
    // 检查当前会话
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        const userData: User = {
          id: session.user.id,
          email: session.user.email || '',
          displayName: session.user.user_metadata?.display_name || session.user.email?.split('@')[0],
          avatarUrl: session.user.user_metadata?.avatar_url,
        }
        setUser(userData)
        onAuthChange(userData)
      }
      setLoading(false)
    })

    // 监听认证状态变化
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        const userData: User = {
          id: session.user.id,
          email: session.user.email || '',
          displayName: session.user.user_metadata?.display_name || session.user.email?.split('@')[0],
          avatarUrl: session.user.user_metadata?.avatar_url,
        }
        setUser(userData)
        onAuthChange(userData)
      } else {
        setUser(null)
        onAuthChange(null)
      }
    })

    return () => subscription.unsubscribe()
  }, [onAuthChange])

  async function signInWithGitHub() {
    setLoading(true)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'github',
      options: {
        redirectTo: window.location.origin,
      },
    })

    if (error) {
      console.error('GitHub登录错误:', error)
      setLoading(false)
    }
  }

  async function signInWithEmail(email: string) {
    setLoading(true)
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.origin,
      },
    })

    if (error) {
      console.error('邮箱登录错误:', error)
    }
    setLoading(false)
  }

  async function signOut() {
    setLoading(true)
    await supabase.auth.signOut()
    setLoading(false)
  }

  if (loading) {
    return (
      <div className="auth-loading">
        <div className="auth-spinner"></div>
      </div>
    )
  }

  if (user) {
    return (
      <div className="auth-user">
        <div className="user-info">
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.displayName} className="user-avatar" />
          ) : (
            <div className="user-avatar-placeholder">
              {user.displayName?.charAt(0).toUpperCase() || user.email.charAt(0).toUpperCase()}
            </div>
          )}
          <span className="user-name">{user.displayName || user.email}</span>
        </div>
        <button className="sign-out-btn" onClick={signOut}>
          退出
        </button>
      </div>
    )
  }

  return (
    <div className="auth-container">
      <h2>登录 DataCanvas</h2>
      <p className="auth-subtitle">开始你的数据可视化之旅</p>

      <div className="auth-methods">
        <button className="github-btn" onClick={signInWithGitHub}>
          <svg viewBox="0 0 24 24" width="20" height="20">
            <path fill="currentColor" d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
          </svg>
          使用 GitHub 登录
        </button>

        <div className="auth-divider">
          <span>或</span>
        </div>

        <EmailLogin onSubmit={signInWithEmail} />
      </div>
    </div>
  )
}

function EmailLogin({ onSubmit }: { onSubmit: (email: string) => void }) {
  const [email, setEmail] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (email) {
      onSubmit(email)
    }
  }

  return (
    <form className="email-form" onSubmit={handleSubmit}>
      <input
        type="email"
        placeholder="输入邮箱地址"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <button type="submit">发送登录链接</button>
    </form>
  )
}
