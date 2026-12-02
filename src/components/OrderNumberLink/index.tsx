/** 订单号统一入口：详情接口需要订单 ID，缺少 ID 时仅展示文本。 */
import type { MouseEvent } from 'react'
import { Link } from 'react-router-dom'

interface OrderNumberLinkProps {
  orderId?: number | string | null
  orderNo?: string | null
  className?: string
}

export default function OrderNumberLink({ orderId, orderNo, className }: OrderNumberLinkProps) {
  const text = orderNo?.trim() || '-'
  const validId = typeof orderId === 'number'
    ? Number.isFinite(orderId) && orderId > 0
    : Boolean(orderId?.trim())

  if (!validId || text === '-') return <span className={className}>{text}</span>

  const stopPropagation = (event: MouseEvent<HTMLAnchorElement>) => event.stopPropagation()
  return (
    <Link
      className={className}
      to={`/order-audit/${encodeURIComponent(String(orderId))}`}
      onClick={stopPropagation}
      aria-label={`查看订单 ${text} 详情`}
    >
      {text}
    </Link>
  )
}
