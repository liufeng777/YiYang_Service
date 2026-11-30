/** 人员管理 - 专业人员统一审核；审核数据与结论接口尚未提供。 */
import { Button, Empty } from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'
import { useNavigate } from 'react-router-dom'
import PageContainer from '@/components/PageContainer'
import './index.less'

export default function StaffAuditDetail() {
  const navigate = useNavigate()

  return (
    <div className="staff-page">
      <PageContainer
        title="专业人员统一审核"
        description="核对执业资质和服务授权"
        extra={(
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/staff')}>
            返回人员列表
          </Button>
        )}
      >
        <div className="staff-card">
          <Empty description="统一审核数据接口尚未提供，暂无法展示审核详情" />
        </div>
      </PageContainer>
    </div>
  )
}
