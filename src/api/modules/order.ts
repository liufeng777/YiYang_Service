import { http } from '@/utils/request'
import type { PageParams, PageResult } from '@/types/api'

export const ORDER_STATUS_MAP: Record<number, string> = {
  1: '待支付',
  2: '待审核',
  3: '生效中',
  4: '已完成',
  5: '已取消',
  6: '已退款',
  7: '退款中',
  8: '退款待审批',
  9: '审核不通过',
}

export interface OrderItem {
  id: number
  order_no?: string
  member_id?: number
  member_name?: string
  service_id?: number
  service_name?: string
  service_count?: number
  institution_id?: number
  amount?: number
  paid_at?: number
  order_status?: number
  status?: number
  remark?: string
  created_at?: number
}

/** 按员工聚合的当日工单简要信息（GET /orders/by-staff）。 */
export interface StaffOrderBrief {
  id?: number
  work_order_id?: number
  order_no?: string
  work_order_no?: string
  member_name?: string
  service_name?: string
  wo_status?: number
  /** 计划服务起止时间（秒）。 */
  planned_start_at?: number
  planned_stop_at?: number
  /** 服务时长（分钟），缺少计划结束时间时用于补算。 */
  duration?: number
  remark?: string
}

export interface StaffOrdersItem {
  staff_id: number
  staff_name?: string
  work_orders?: StaffOrderBrief[]
}

export interface StaffOrdersResponse {
  date: string
  institution_id: number
  list: StaffOrdersItem[]
}

/** 按天查看上门服务人员的工单，date 格式为 YYYY-MM-DD。 */
export function getOrdersByStaff(date?: string) {
  return http.get<StaffOrdersResponse>('/v1/staff/orders/by-staff', date ? { date } : {})
}

export interface OrderPayLog {
  log_id?: number
  order_id?: number
  order_no?: string
  order_type?: number
  amount?: string
  channel_type?: number
  status?: number
  transaction_id?: string
  transaction_fee?: string
  create_at?: number
  paid_at?: number
  matched_at?: number
}

export interface OrderDetail {
  address_detail: string
  address_region: string
  amount: string
  is_use_consumables: number
  consumables_desc: string
  consumables: string[]
  confirm_reason?: string
  confirm_result?: number
  confirmed_at?: number
  confirmed_by?: number
  confirmed_by_name?: string
  contact_name?: string
  contact_phone?: string
  id: number | string
  institution_name: string
  member_age?: number
  member_chronic_disease: string[]
  member_gender?: number
  member_health_record: Array<{
    data_source: number
    is_abnormal: number
    metric_id?: number
    metric_code?: string
    metric_name: string
    metric_value: string
    record_time: number
    source_name?: string
    unit: string
  }>
  member_id: number
  member_name: string
  order_no: string
  order_status: number
  pay_logs?: OrderPayLog[]
  remark: string
  service_id: number
  service_name: string
  services: string[]
}

export interface OrderListParams extends PageParams {
  keyword?: string
  /** 0-全部；其他值按订单状态精确筛选。 */
  order_status?: number
}

export function getOrders(params: OrderListParams) {
  return http.get<PageResult<OrderItem>>('/v1/staff/orders', { ...params })
}

export function getPendingConfirmOrders(params: PageParams & { keyword?: string }) {
  return http.get<PageResult<OrderItem>>('/v1/staff/orders/pending-confirm', { ...params })
}

export function getOrderDetail(id: number | string) {
  return http.get<OrderDetail>(`/v1/staff/orders/${id}`)
}

/** 订单审核结论：1-通过；2-不通过。 */
export interface OrderConfirmReq {
  decision: 1 | 2
  /** 不通过原因（decision=2 时填写）。 */
  reject_reason?: string
}

/** 订单审核：通过与不通过统一调用确认接口，用 decision 区分结论。 */
export function confirmOrder(id: number | string, data: OrderConfirmReq) {
  return http.post<null>(`/v1/staff/orders/${id}/confirm`, data)
}

/** 订单关闭 / 取消（POST /orders/{id}/cancel）。 */
export function cancelOrder(id: number | string, data: Record<string, unknown> = {}) {
  return http.post<null>(`/v1/staff/orders/${id}/cancel`, data)
}
