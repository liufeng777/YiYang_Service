/**
 * 路由懒加载（带 chunk 失效容错）
 * 发布新版本后，旧页面可能仍引用已下线的哈希 chunk，动态导入会直接失败导致白屏。
 * 处理策略：首次遇到动态模块加载失败时自动刷新当前路由；刷新后仍失败则渲染可见错误页，
 * 由用户手动刷新重试，避免出现白屏或无限刷新。
 */
import { lazy } from 'react'
import type { ComponentType, LazyExoticComponent } from 'react'
import { Button, Result } from 'antd'

type LazyModule = { default: ComponentType }
type LazyFactory = () => Promise<LazyModule>

const RELOAD_KEY_PREFIX = 'yiyang:route-chunk-reload:'
/** 自动刷新后等待浏览器跳转的兜底时长：刷新被阻止（iframe 等受限环境）时改为展示错误页 */
const RELOAD_TIMEOUT = 5000

/**
 * hash 路由下 pathname 恒为同一个入口文件，需连同 hash（当前页面路由）一起作为重载标记，
 * 避免不同页面互相干扰（A 页重载过不影响 B 页首次重试）。
 */
const getReloadKey = () => `${RELOAD_KEY_PREFIX}${window.location.pathname}${window.location.hash}`

const hasReloaded = () => {
  try {
    return window.sessionStorage.getItem(getReloadKey()) === '1'
  } catch {
    return false
  }
}

/** 记录已重载标记；sessionStorage 不可用（隐私模式等）时返回 false，用于跳过刷新防死循环 */
const markReloaded = () => {
  try {
    window.sessionStorage.setItem(getReloadKey(), '1')
    return true
  } catch {
    return false
  }
}

const clearReloaded = () => {
  try {
    window.sessionStorage.removeItem(getReloadKey())
  } catch {
    /* 忽略存储不可用 */
  }
}

/**
 * 当前 JS 上下文中已触发自动刷新的页面标记。
 * StrictMode 下 lazy factory 可能被调用两次，第二次需复用同一「等待刷新」状态，
 * 避免被误判为「刷新后仍失败」而闪出错误页。
 */
let pendingReloadKey: string | null = null

const isDynamicImportError = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error)
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|ChunkLoadError/i.test(message)
}

function ChunkLoadFallback() {
  return (
    <Result
      status="warning"
      title="页面资源加载失败"
      subTitle="应用可能已发布新版本，或网络连接中断。请刷新页面后重试。"
      extra={
        <Button type="primary" onClick={() => window.location.reload()}>
          刷新页面
        </Button>
      }
    />
  )
}

/** 保持加载态等待浏览器完成刷新，避免旧页面先渲染错误；刷新被阻止时超时渲染错误页兜底 */
const waitForReload = () =>
  new Promise<LazyModule>((resolve) => {
    window.setTimeout(() => resolve({ default: ChunkLoadFallback }), RELOAD_TIMEOUT)
  })

/**
 * 替代 React.lazy 的路由懒加载封装：
 * - 动态模块加载失败（版本更新 / 网络中断）时自动刷新一次当前路由
 * - 刷新后仍失败则渲染错误页，不再刷新
 * - 加载成功时清除重载标记，保证后续版本更新仍能自动恢复
 */
export default function lazyWithReload(factory: LazyFactory): LazyExoticComponent<ComponentType> {
  return lazy(async () => {
    try {
      const module = await factory()
      clearReloaded()
      return module
    } catch (error) {
      if (!isDynamicImportError(error)) throw error

      const reloadKey = getReloadKey()
      // 本轮已触发刷新（StrictMode 重复调用）：继续等待刷新完成
      if (pendingReloadKey === reloadKey) return waitForReload()

      if (!hasReloaded() && markReloaded()) {
        pendingReloadKey = reloadKey
        window.location.reload()
        return waitForReload()
      }

      return { default: ChunkLoadFallback }
    }
  })
}
