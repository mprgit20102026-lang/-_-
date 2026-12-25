import { getDriveAccessToken, refreshDriveToken } from '../lib/firebase';
import type { ErpWorkspaceData } from '../types/erp';

export interface DriveBackupFile {
  id: string;
  name: string;
  createdTime: string;
  size?: string;
}

const BACKUP_PREFIX = 'fatoortak-backup-';

async function requireToken(): Promise<string> {
  const existing = getDriveAccessToken();
  if (existing) return existing;
  const refreshed = await refreshDriveToken();
  if (!refreshed) {
    throw new Error('تعذر الحصول على إذن الوصول إلى Google Drive. يرجى إعادة تسجيل الدخول والموافقة.');
  }
  return refreshed;
}

async function driveFetch(url: string, init?: RequestInit): Promise<Response> {
  let token = await requireToken();
  let res = await fetch(url, {
    ...init,
    headers: {
      ...(init?.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (res.status === 401) {
    token = (await refreshDriveToken()) || '';
    if (!token) throw new Error('انتهت جلسة Google Drive. يرجى إعادة تسجيل الدخول.');
    res = await fetch(url, {
      ...init,
      headers: {
        ...(init?.headers || {}),
        Authorization: `Bearer ${token}`,
      },
    });
  }
  return res;
}

export async function listDriveBackups(): Promise<DriveBackupFile[]> {
  const q = encodeURIComponent(`name contains '${BACKUP_PREFIX}' and trashed = false`);
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=createdTime desc&pageSize=20&fields=files(id,name,createdTime,size)`,
  );
  if (!res.ok) {
    throw new Error('تعذر قراءة قائمة النسخ الاحتياطية من Google Drive.');
  }
  const data = (await res.json()) as { files?: DriveBackupFile[] };
  return data.files || [];
}

export async function uploadDriveBackup(snapshot: ErpWorkspaceData): Promise<DriveBackupFile> {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const safeCompany = (snapshot.company?.name || 'company').replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 24);
  const fileName = `${BACKUP_PREFIX}${safeCompany}-${timestamp}.json`;

  const payload = JSON.stringify(
    {
      formatVersion: 1,
      app: 'فاتورتك بإيدك',
      exportedAt: new Date().toISOString(),
      workspace: snapshot,
    },
    null,
    2,
  );

  const metadata = {
    name: fileName,
    mimeType: 'application/json',
  };

  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', new Blob([payload], { type: 'application/json' }));

  const res = await driveFetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,size',
    {
      method: 'POST',
      body: form,
    },
  );

  if (!res.ok) {
    throw new Error('فشل رفع النسخة الاحتياطية إلى Google Drive.');
  }
  return (await res.json()) as DriveBackupFile;
}

export async function downloadDriveBackup(fileId: string): Promise<ErpWorkspaceData> {
  const res = await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`);
  if (!res.ok) {
    throw new Error('تعذر تنزيل النسخة الاحتياطية من Google Drive.');
  }
  const parsed = (await res.json()) as { workspace?: ErpWorkspaceData };
  if (!parsed?.workspace?.company) {
    throw new Error('ملف النسخة الاحتياطية غير صالح أو تالف.');
  }
  return parsed.workspace;
}

export async function deleteDriveBackup(fileId: string): Promise<void> {
  const res = await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
  });
  if (!res.ok && res.status !== 204) {
    throw new Error('تعذر حذف النسخة الاحتياطية من Google Drive.');
  }
}
