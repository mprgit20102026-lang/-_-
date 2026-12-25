import { useState } from 'react';
import { Building2, Shield } from 'lucide-react';
import { RBAC_MATRIX } from '../data/reference';
import type { PageId, WorkspacePreferences } from '../types/erp';
import { EmptyLedgerState } from '../components/EmptyLedgerState';

interface OrganizationPageProps {
  preferences: WorkspacePreferences;
  onNavigate: (page: PageId) => void;
}

type OrgTab = 'companies' | 'roles' | 'security';

export function OrganizationPage({ preferences, onNavigate }: OrganizationPageProps) {
  const [activeTab, setActiveTab] = useState<OrgTab>('roles');

  return (
    <div className="space-y-6 md:space-y-8 anim-page-enter">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-heading">الشركات والموظفون</h1>
          <p className="mt-1.5 text-sm text-subtle">
            هيكل تعدد الشركات والفروع، مصفوفة الصلاحيات والموافقات، والحماية وإدارة الجلسات.
          </p>
        </div>

        <div className="segment-track flex items-center gap-1 rounded-xl p-1 overflow-x-auto">
          {(
            [
              { id: 'companies', label: 'الشركات والفروع' },
              { id: 'roles', label: 'مصفوفة الصلاحيات' },
              { id: 'security', label: 'الحماية والجلسات' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[38px] rounded-lg px-4 text-xs whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === tab.id ? 'segment-active' : 'segment-idle'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'roles' && (
        <section className="surface-royal rounded-2xl overflow-hidden">
          <div className="px-6 py-5 border-b hairline-divider">
            <h2 className="text-base md:text-lg font-bold text-heading">
              مصفوفة الأدوار والصلاحيات المقترحة
            </h2>
            <p className="mt-1 text-xs text-subtle">
              صلاحيات مستقلة لكل شركة وفرع ومستودع، مع فصل تام بين الإعداد والاعتماد والتدقيق.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-xs md:text-sm">
              <thead>
                <tr className="border-b hairline-divider text-subtle bg-surface-subtle">
                  <th className="py-3 px-4 text-right font-semibold">الدور الوظيفي</th>
                  <th className="py-3 px-4 text-right font-semibold">النطاق</th>
                  <th className="py-3 px-4 text-right font-semibold">الفواتير</th>
                  <th className="py-3 px-4 text-right font-semibold">المحاسبة</th>
                  <th className="py-3 px-4 text-right font-semibold">المخزون</th>
                  <th className="py-3 px-4 text-right font-semibold">الموافقات</th>
                  <th className="py-3 px-4 text-right font-semibold">الإعدادات</th>
                </tr>
              </thead>
              <tbody className="divide-y hairline-divider">
                {RBAC_MATRIX.map((row) => (
                  <tr key={row.role} className="hover:bg-surface-subtle/60 transition-colors">
                    <td className="py-3.5 px-4 font-semibold text-heading">{row.role}</td>
                    <td className="py-3.5 px-4 text-body">{row.scope}</td>
                    <td className="py-3.5 px-4 text-body">{row.invoices}</td>
                    <td className="py-3.5 px-4 font-medium text-accent">{row.accounting}</td>
                    <td className="py-3.5 px-4 text-body">{row.inventory}</td>
                    <td className="py-3.5 px-4 text-body">{row.approvals}</td>
                    <td className="py-3.5 px-4 text-subtle">{row.settings}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'companies' && (
        <div className="space-y-6">
          <div className="surface-royal rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs text-subtle">مساحة العمل المحلية الحالية</p>
              <h2 className="text-lg font-bold text-heading">{preferences.companyName}</h2>
              <p className="text-sm text-body">{preferences.branchName}</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-gold-soft bg-surface-subtle px-5 text-xs font-semibold text-heading hover:border-gold-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              تعديل بيانات الشركة
            </button>
          </div>

          <EmptyLedgerState
            icon={<Building2 className="h-6 w-6" aria-hidden="true" />}
            title="إدارة عدة شركات وفروع متاحة في المرحلة الثانية"
            description="سيُربط كل كيان بحساب مستقل، دليل حسابات خاص، عملة أساسية، وموظفين بصلاحيات معزولة تماماً عن بقية الشركات."
            phaseNote="الربط الفعلي مع قاعدة البيانات والمصادقة عبر Google يبدأ في المرحلة الثانية."
            actionLabel="شرح الحساب الإلزامي"
            onAction={() => onNavigate('account')}
          />
        </div>
      )}

      {activeTab === 'security' && (
        <EmptyLedgerState
          icon={<Shield className="h-6 w-6" aria-hidden="true" />}
          title="بنية الحماية والجلسات وسجل التدقيق"
          description="ستتيح هذه الصفحة إدارة الجلسات النشطة والأجهزة المصرح لها وسياسات تشفير البيانات المحلية والاطلاع على سجل النشاط الكامل لكل مستخدم."
          phaseNote="تُنفذ بالتزامن مع نظام تسجيل الدخول عبر Google في المرحلة الثانية."
          actionLabel="عرض آلية الحساب الإلزامي"
          onAction={() => onNavigate('account')}
        />
      )}
    </div>
  );
}
