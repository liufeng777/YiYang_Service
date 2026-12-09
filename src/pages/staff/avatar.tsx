/**
 * 人员头像
 * - StaffAvatar：展示用头像（有地址显示图片，无地址显示姓名首字占位）
 * - AvatarUpload：上传控件，先调用上传接口再回填图片地址
 */
import { useState } from 'react'
import { App, Button, Space, Upload } from 'antd'
import type { UploadProps } from 'antd'
import { DeleteOutlined, UploadOutlined } from '@ant-design/icons'
import { uploadApi } from '@/api'

const ACCEPT = 'image/png,image/jpeg,image/webp'
/** 头像大小上限 2MB */
const MAX_SIZE = 2 * 1024 * 1024

export function StaffAvatar({
  src,
  name,
  size = 36,
}: {
  src?: string
  name?: string
  size?: number
}) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.4) }
  if (src) {
    return <img className="staff-avatar" style={style} src={src} alt={name ? `${name}的头像` : '人员头像'} />
  }
  return (
    <span className="staff-avatar staff-avatar--empty" style={style}>
      {(name || '-').slice(0, 1)}
    </span>
  )
}

export function AvatarUpload({
  value,
  onChange,
  disabled = false,
  fallbackName,
  onUploadingChange,
}: {
  value?: string
  /** 作为 Form.Item 子组件时由 antd 注入 */
  onChange?: (url?: string) => void
  disabled?: boolean
  /** 无头像时占位显示的首字来源（通常是人员姓名） */
  fallbackName?: string
  /** 上传状态变化回调：上传未返回时父级需要禁用表单提交按钮 */
  onUploadingChange?: (uploading: boolean) => void
}) {
  const { message } = App.useApp()
  const [uploading, setUploading] = useState(false)

  const updateUploading = (next: boolean) => {
    setUploading(next)
    onUploadingChange?.(next)
  }

  const beforeUpload: UploadProps['beforeUpload'] = async (file) => {
    if (!ACCEPT.split(',').includes(file.type)) {
      message.warning('仅支持 PNG / JPG / WebP 格式的图片')
      return Upload.LIST_IGNORE
    }
    if (file.size > MAX_SIZE) {
      message.warning('头像图片需小于 2MB')
      return Upload.LIST_IGNORE
    }
    updateUploading(true)
    try {
      const res = await uploadApi.uploadFile(file, 'staff/avatar')
      if (res?.url) {
        onChange?.(res.url)
        message.success('头像已上传')
      } else {
        message.warning('上传成功但未返回图片地址，请重试')
      }
    } catch {
      /* 错误提示由拦截器统一处理 */
    } finally {
      updateUploading(false)
    }
    /* 手动上传，阻止 antd 的默认请求 */
    return false
  }

  return (
    <div className="staff-avatar-upload">
      <StaffAvatar src={value} name={fallbackName} size={80} />
      <div className="staff-avatar-upload__content">
        <div className="staff-avatar-upload__title">人员头像</div>
        <div className="staff-avatar-upload__hint">
          {uploading ? '头像上传中，请稍候…' : '支持 PNG / JPG / WebP，建议 1:1 正方形，小于 2MB。'}
        </div>
        <Space className="staff-avatar-upload__actions" size={8} wrap>
          <Upload
            accept={ACCEPT} showUploadList={false} beforeUpload={beforeUpload}
            disabled={disabled || uploading}
          >
            <Button size="small" icon={<UploadOutlined />} loading={uploading} disabled={disabled}>
              {value ? '更换头像' : '上传头像'}
            </Button>
          </Upload>
          {value && (
            <Button size="small" danger icon={<DeleteOutlined />} disabled={disabled || uploading} onClick={() => onChange?.(undefined)}>
              移除
            </Button>
          )}
        </Space>
      </div>
    </div>
  )
}
