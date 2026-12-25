import { useState } from 'react';
import { CloudUpload, HardDriveDownload, RefreshCw, Trash2 } from 'lucide-react';
import {
  deleteDriveBackup,
  downloadDriveBackup,
  listDriveBackups,
  uploadDriveBackup,
  type DriveBackupFile,
} from '../services/driveBackup';
import type { ErpWorkspaceData } from '../types/erp';
import { ConfirmDialog } from './ConfirmDialog';

interface GoogleDriveBackupPanelProps {
  workspace: ErpWorkspaceData;
  onRestoreWorkspace: (snapshot: ErpWorkspaceData) => Promise<void>;
  onBackupUploaded: (isoDate: string) => Promise<void>;
}

export function GoogleDriveBackupPanel({
  workspace,
  onRestoreWorkspace,
  onBackupUploaded,
}: GoogleDriveBackupPanelProps) {
  const [backups, setBackups] = useState<DriveBackupFile[]>([]);
  const [loadedList, setLoadedList] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<
    { type: 'restore' | 'delete'; file: DriveBackupFile } | null
  >(null);

  const handleLoadList = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const files = await listDriveBackups();
      setBackups(files);
      setLoadedList(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل قائمة النسخ من Google Drive.');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateBackup = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const file = await uploadDriveBackup(workspace);
      await onBackupUploaded(file.createdTime || new Date().toISOString());
      setNotice(`تم رفع النسخة الاحتياطية بنجاح: ${file.name}`);
      const files = await listDriveBackups();
      setBackups(files);
      setLoadedList(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'فشل رفع النسخة الاحتياطية.');
    } finally {
      setBusy(false);
    }
  };

  const executePending = async () => {
    if (!pendingAction) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (pendingAction.type === 'restore') {
        const snapshot = await downloadDriveBackup(pendingAction.file.id);
        await onRestoreWorkspace(snapshot);
        setNotice(`تمت استعادة البيانات من النسخة «${pendingAction.file.name}» بنجاح.`);
      } else {
        await deleteDriveBackup(pendingAction.file.id);
        setBackups((prev) => prev.filter((f) => f.id !== pendingAction.file.id));
        setNotice(`تم حذف النسخة «${pendingAction.file.name}» من Google Drive.`);
      }
      setPendingAction(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إتمام العملية.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="surface-royal rounded-2xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b hairline-divider pb-4">
        <div>
          <h2 className="text-lg font-bold text-heading">النسخ الاحتياطي عبر Google Drive</h2>
          <p className="mt-1 text-xs text-subtle">
            يُستخدم Google Drive لحفظ نسخ احتياطية مستقلة من فواتيرك وحساباتك واستعادتها عند الحاجة بإذنك فقط. قاعدة البيانات الموحّدة تبقى المرجع الأساسي للعمل.
          </p>
          {workspace.company?.lastBackupAt && (
            <p className="mt-1.5 text-[11px] font-medium text-accent">
              آخر نسخة محفوظة: {new Date(workspace.company.lastBackupAt).toLocaleString('ar')}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleLoadList()}
            disabled={busy}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border hairline-divider bg-surface-subtle px-3.5 text-xs font-semibold text-heading hover:border-gold-soft cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>عرض النسخ</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCreateBackup()}
            disabled={busy || !workspace.company}
            className="surface-gold-cta inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 text-xs cursor-pointer disabled:opacity-50"
          >
            <CloudUpload className="h-4 w-4" aria-hidden="true" />
            <span>{busy ? 'جارٍ التنفيذ...' : 'إنشاء نسخة الآن'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <p role="status" className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs font-semibold text-heading">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-xs text-heading">
          {error}
        </p>
      )}

      {loadedList && (
        backups.length === 0 ? (
          <p className="text-xs text-subtle py-4 text-center">
            لا توجد نسخ احتياطية محفوظة من التطبيق على حساب Google Drive بعد.
          </p>
        ) : (
          <div className="divide-y hairline-divider rounded-xl border hairline-divider overflow-hidden">
            {backups.map((file) => (
              <div key={file.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-heading truncate" dir="ltr">{file.name}</p>
                  <p className="text-[11px] text-subtle mt-0.5">
                    {new Date(file.createdTime).toLocaleString('ar')}
                    {file.size ? ` · ${Math.max(1, Math.round(Number(file.size) / 1024))} KB` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setPendingAction({ type: 'restore', file })}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-gold-soft bg-surface-subtle px-3 text-xs font-semibold text-heading hover:border-gold-400 cursor-pointer disabled:opacity-50"
                  >
                    <HardDriveDownload className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                    <span>استعادة</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setPendingAction({ type: 'delete', file })}
                    aria-label={`حذف ${file.name}`}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border hairline-divider text-rose-500 hover:bg-rose-500/10 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      <ConfirmDialog
        open={Boolean(pendingAction)}
        title={pendingAction?.type === 'restore' ? 'تأكيد استعادة النسخة الاحتياطية' : 'تأكيد حذف النسخة من Google Drive'}
        description={
          pendingAction?.type === 'restore'
            ? `سيتم استبدال/تحديث بيانات الشركة بالسجلات الموجودة في الملف «${pendingAction.file.name}». هل أنت متأكد من المتابعة؟`
            : `هل تريد حذف الملف «${pendingAction?.file.name}» نهائياً من Google Drive؟ لا يمكن التراجع عن هذه الخطوة.`
        }
        confirmLabel={pendingAction?.type === 'restore' ? 'نعم، استعادة البيانات' : 'نعم، حذف الملف'}
        danger={pendingAction?.type === 'delete'}
        busy={busy}
        onConfirm={() => void executePending()}
        onCancel={() => setPendingAction(null)}
      />
    </section>
  );
}
