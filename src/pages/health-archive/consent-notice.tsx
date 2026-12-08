/**
 * 建档合规告知：个人信息处理与健康档案授权告知。
 * 展示在「新增健康档案」抽屉底部，默认只显示摘要，展开可读完整条款；必须勾选同意后才能提交建档。
 * 文案口径与项目实际一致：实名核验、健康评估、慢病与指标管理、健康方案、随访与服务对接，
 * 处理方为平台运营方 + 实际承接机构 + 该机构授权的医生/健管师，不含营销推广授权。
 */
import { Checkbox, Collapse, Form } from 'antd'

/** 告知版本：文案修订时递增，便于追溯用户同意的是哪一版（当前接口无落库字段，仅界面展示与后续扩展）。 */
export const ARCHIVE_CONSENT_VERSION = 'v1 · 2026-12-08'

/** 折叠状态下的摘要，一句话说明处理目的。 */
export const ARCHIVE_CONSENT_SUMMARY =
  '为完成本次健康档案建档与后续健康管理服务，需在必要范围内处理该成员的健康相关个人信息。'

export interface ArchiveConsentClause {
  title: string
  content: string
}

export const ARCHIVE_CONSENT_CLAUSES: ArchiveConsentClause[] = [
  {
    title: '处理目的与范围',
    content:
      '为完成本次建档的实名核验，以及后续的健康评估、慢病与指标管理、健康方案制定、随访和服务对接，平台将在必要范围内处理该成员的姓名、身份证号、手机号等身份信息，及其健康史（既往病史、家族史、过敏史、手术史）、生活方式、体征与指标记录、检查检验报告、评估与随访及服务记录。',
  },
  {
    title: '处理主体与权限',
    content:
      '上述信息由平台运营方、实际承接服务的机构，以及该机构授权的医生、健康管理师等医护人员，在各自职责与最小必要权限范围内查看、使用和更新；未获授权的人员无权访问。',
  },
  {
    title: '代家人申请',
    content:
      '代家人申请前，请取得成员本人或合法代理人的同意。您仅能查看自己有权访问的成员档案，本授权不授予其他家属访问权限。',
  },
  {
    title: '用途限制',
    content:
      '本授权仅限上述健康服务用途，不包含营销推广授权；如需向成员推送活动或推广信息，将另行征得同意。',
  },
  {
    title: '撤回方式与影响',
    content:
      '您可通过客服或所属机构工作人员申请撤回授权。撤回后平台将向您说明对相关服务（如档案完善、健康评估与随访）的影响，并依法保留必要的信息处理记录。',
  },
]

/** 必勾校验：未勾选同意时阻止提交建档。 */
export function validateArchiveConsent(_rule: unknown, value?: boolean) {
  return value
    ? Promise.resolve()
    : Promise.reject(new Error('请阅读并勾选同意上述告知后再建立健康档案'))
}

/** 告知卡片：摘要 + 可展开条款 + 同意勾选（Form.Item name="consent"）。 */
export default function ArchiveConsentNotice() {
  return (
    <div className="archive-consent">
      <div className="archive-consent__head">
        <span className="archive-consent__title">个人信息处理与健康档案授权告知</span>
      </div>
      <p className="archive-consent__summary">{ARCHIVE_CONSENT_SUMMARY}</p>
      <Collapse
        ghost
        className="archive-consent__detail"
        items={[
          {
            key: 'clauses',
            label: '查看完整告知',
            children: (
              <ol className="archive-consent__clauses">
                {ARCHIVE_CONSENT_CLAUSES.map((clause) => (
                  <li key={clause.title}>
                    <strong>{clause.title}：</strong>
                    {clause.content}
                  </li>
                ))}
              </ol>
            ),
          },
        ]}
      />
      <Form.Item
        name="consent"
        valuePropName="checked"
        className="archive-consent__confirm"
        rules={[{ validator: validateArchiveConsent }]}
      >
        <Checkbox>我已阅读并同意上述告知，并已取得成员本人或合法代理人的同意</Checkbox>
      </Form.Item>
    </div>
  )
}
