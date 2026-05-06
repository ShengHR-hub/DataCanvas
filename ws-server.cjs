/**
 * DataCanvas Yjs WebSocket 协作服务器
 *
 * 使用 y-websocket 官方 setupWSConnection 接管连接逻辑：
 * - ✅ 心跳检测（Ping/Pong）
 * - ✅ 断线拦截
 * - ✅ 自动广播 awareness.removeStates（消灭幽灵光标）
 * - ✅ 持久化支持（可选 leveldb）
 */

const WebSocket = require('ws')
const http = require('http')
const { setupWSConnection } = require('y-websocket/bin/utils')

const PORT = 1235

// 创建 HTTP 服务器（y-websocket 需要）
const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' })
  res.end('DataCanvas Yjs WebSocket Server')
})

// 创建 WebSocket 服务器
const wss = new WebSocket.Server({ server })

// 使用官方 setupWSConnection 接管所有连接
wss.on('connection', (ws, req) => {
  setupWSConnection(ws, req)
})

// 启动服务器
server.listen(PORT, () => {
  console.log('')
  console.log('╔════════════════════════════════════════════╗')
  console.log('║   DataCanvas Yjs 协作服务器已启动         ║')
  console.log(`║   地址: ws://localhost:${PORT}               ║`)
  console.log('║   引擎: y-websocket/setupWSConnection     ║')
  console.log('║   等待客户端连接...                       ║')
  console.log('╚════════════════════════════════════════════╝')
  console.log('')
})

// 错误处理
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`❌ 端口 ${PORT} 已被占用！请先关闭占用该端口的程序。`)
  } else {
    console.error('❌ 服务器启动失败:', err.message)
  }
  process.exit(1)
})
