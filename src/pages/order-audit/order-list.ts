import { getOrders, type OrderItem } from '@/api/modules/order'

const FETCH_PAGE_SIZE = 100

/** 获取当前关键字的全部订单，避免只按首页拆分造成已审核订单和计数缺失。 */
export async function fetchAllOrders(keyword: string): Promise<OrderItem[]> {
  const params = { order_status: 0, keyword: keyword || undefined }
  const first = await getOrders({ page: 1, page_size: FETCH_PAGE_SIZE, ...params })
  const pageSize = first.page_size > 0 ? first.page_size : FETCH_PAGE_SIZE
  const pageCount = Math.ceil(first.total / pageSize)
  if (pageCount <= 1) return first.list

  const remaining = await Promise.all(
    Array.from({ length: pageCount - 1 }, (_, index) => getOrders({
      page: index + 2,
      page_size: pageSize,
      ...params,
    })),
  )

  // 同一订单 ID 只保留一条，避免拉取期间数据变动导致重复计数。
  return Array.from(new Map(
    [first, ...remaining].flatMap((result) => result.list).map((order) => [order.id, order]),
  ).values())
}

export function getOrderStatus(order: OrderItem): number {
  return order.order_status ?? order.status ?? 0
}

export function splitOrdersByAudit(orders: OrderItem[]) {
  return orders.reduce<{ pending: OrderItem[]; reviewed: OrderItem[] }>((groups, order) => {
    groups[getOrderStatus(order) === 2 ? 'pending' : 'reviewed'].push(order)
    return groups
  }, { pending: [], reviewed: [] })
}
