/**
 * 新增执业资质
 * 文件先经 /upload 上传，再调用 /staffs/{id}/credentials；不包含未定义的 OCR 流程。
 */
import { useEffect, useState } from 'react'
import { App, Button, Card, DatePicker, Form, Input, Spin, Upload } from 'antd'
import type { UploadFile, UploadProps } from 'antd'
import { ArrowLeftOutlined, UploadOutlined } from '@ant-design/icons'
import type { Dayjs } from 'dayjs'
import { useNavigate, useParams } from 'react-router-dom'
import PageContainer from '@/components/PageContainer'
import { staffApi, uploadApi } from '@/api'
import type { StaffDetail } from '@/api/modules/staff'
import './index.less'

interface CredentialForm {
  credential_type: string
  valid_until: Dayjs
}

export interface CredentialDraft {
  credential_type?: string
  valid_until?: Dayjs
  file_urls: string[]
}

interface CredentialUploadProps {
  /** 嵌入新增人员向导时，仅维护草稿，由父页面在人员创建后保存。 */
  embedded?: boolean
  onDraftChange?: (draft: CredentialDraft) => void
  onUploadingChange?: (uploading: boolean) => void
  /** 当前文件列表中的全部文件均已上传成功并取得 URL。 */
  onUploadReadyChange?: (ready: boolean) => void
}

export default function CredentialUpload({
  embedded = false,
  onDraftChange,
  onUploadingChange,
  onUploadReadyChange,
}: CredentialUploadProps) {
  const navigate = useNavigate()
  const { id } = useParams()
  const { message } = App.useApp()
  const [form] = Form.useForm<CredentialForm>()
  const [staff, setStaff] = useState<StaffDetail>()
  const [fileList, setFileList] = useState<UploadFile[]>([])
  const [uploadedUrls, setUploadedUrls] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(false)
  const [pendingUploadCount, setPendingUploadCount] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const fileUrls = fileList.flatMap((file) => {
    const url = uploadedUrls[file.uid]
    return file.status === 'done' && url ? [url] : []
  })
  const uploading = pendingUploadCount > 0
  const uploadReady = !uploading && fileList.length > 0 && fileList.every(
    (file) => file.status === 'done' && Boolean(uploadedUrls[file.uid]),
  )

  useEffect(() => {
    if (embedded || !id) return
    setLoading(true)
    staffApi.getStaffDetail(id).then(setStaff).catch(() => undefined).finally(() => setLoading(false))
  }, [embedded, id])

  useEffect(() => {
    if (!embedded) return
    const completedFileUrls = fileList.flatMap((file) => {
      const url = uploadedUrls[file.uid]
      return file.status === 'done' && url ? [url] : []
    })
    onDraftChange?.({ ...form.getFieldsValue(), file_urls: completedFileUrls })
  }, [embedded, fileList, uploadedUrls, form, onDraftChange])

  useEffect(() => {
    onUploadingChange?.(uploading)
  }, [onUploadingChange, uploading])

  useEffect(() => {
    onUploadReadyChange?.(uploadReady)
  }, [onUploadReadyChange, uploadReady])

  const customRequest: UploadProps['customRequest'] = async (options) => {
    const file = options.file as File & { uid: string }
    setPendingUploadCount((count) => count + 1)
    // 重试同一文件时，旧 URL 不能继续作为本次上传成功的依据。
    setUploadedUrls((prev) => {
      if (!prev[file.uid]) return prev
      const next = { ...prev }
      delete next[file.uid]
      return next
    })
    try {
      const res = await uploadApi.uploadFile(file, 'credentials')
      if (!res.url) throw new Error('上传响应未包含 URL')
      setUploadedUrls((prev) => ({ ...prev, [file.uid]: res.url as string }))
      options.onSuccess?.(res)
      message.success(`${options.filename}上传成功`)
    } catch (error) {
      options.onError?.(error as Error)
      message.error(`${options.filename}上传失败`)
    } finally {
      setPendingUploadCount((count) => Math.max(0, count - 1))
    }
  }

  const submit = async () => {
    if (embedded || !id) return
    if (!uploadReady) {
      message.warning(
        uploading || fileUrls.length
          ? '请等待所有资质文件上传成功后再保存'
          : '请至少成功上传一份资质文件',
      )
      return
    }
    const values = await form.validateFields()
    setSubmitting(true)
    try {
      await staffApi.createCredential(id, {
        credential_type: values.credential_type.trim(),
        valid_until: values.valid_until.format('YYYY-MM-DD'),
        file_urls: fileUrls,
      })
      message.success('执业资质已保存')
      navigate(`/staff/${id}`)
    } catch {
      // 请求失败时保留表单
    } finally {
      setSubmitting(false)
    }
  }

  const content = (
    <Spin spinning={loading}>
      <Card variant="borderless" className="staff-card">
        <Form
          form={form}
          layout="vertical"
          onValuesChange={() => {
            if (embedded) onDraftChange?.({ ...form.getFieldsValue(), file_urls: fileUrls })
          }}
        >
          <Form.Item name="credential_type" label="资质类型" rules={[{ required: true, whitespace: true, message: '请输入资质类型' }]}>
            <Input placeholder="如：护士执业证书" maxLength={100} />
          </Form.Item>
          <Form.Item name="valid_until" label="有效期至" rules={[{ required: true, message: '请选择有效期' }]}>
            <DatePicker />
          </Form.Item>
          <Form.Item label="资质文件" required>
            <Upload
              multiple
              fileList={fileList}
              customRequest={customRequest}
              onChange={({ fileList: nextFiles }) => setFileList(nextFiles)}
              onRemove={(file) => {
                setUploadedUrls((prev) => {
                  const next = { ...prev }
                  delete next[file.uid]
                  return next
                })
              }}
            >
              <Button icon={<UploadOutlined />} loading={uploading}>上传文件</Button>
            </Upload>
          </Form.Item>
        </Form>
        {!embedded && (
          <div className="staff-detail__actions">
            <Button onClick={() => navigate(`/staff/${id}`)}>取消</Button>
            <Button type="primary" loading={submitting} disabled={!uploadReady} onClick={submit}>保存资质</Button>
          </div>
        )}
      </Card>
    </Spin>
  )

  if (embedded) return <div className="staff-credential-embedded">{content}</div>

  return (
    <div className="staff-page">
      <PageContainer
        title="新增执业资质"
        description={staff ? `为 ${staff.name} 上传资质文件并登记有效期` : '上传资质文件并登记有效期'}
        extra={<Button icon={<ArrowLeftOutlined />} onClick={() => navigate(`/staff/${id}`)}>返回人员详情</Button>}
      >
        {content}
      </PageContainer>
    </div>
  )
}
