import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  DEFAULT_CHART_OF_ACCOUNTS,
  DOCUMENT_TYPE_META,
  SYSTEM_ACCOUNT_IDS,
  buildClosingJournalLines,
  buildDocumentJournalLines,
  buildReversalJournalLines,
  buildVoucherJournalLines,
  computeAccountBalanceDelta,
  computeDocumentTotals,
  makeIdempotencyKey,
  makeSafeId,
  roundMoney,
} from '../lib/erpEngine';
import type {
  AccountRecord,
  AccountType,
  AccountNature,
  AuditLogRecord,
  BusinessActivityId,
  CommercialDocumentRecord,
  CompanyRecord,
  ContactRecord,
  ContactType,
  DocumentLine,
  DocumentType,
  ErpWorkspaceData,
  JournalEntryRecord,
  JournalLineRecord,
  ProductRecord,
  VoucherRecord,
  VoucherType,
} from '../types/erp';

const QUERY_CAP = 200;

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export function formatSequentialCode(prefix: string, num: number): string {
  return `${prefix}-${String(num).padStart(4, '0')}`;
}

export async function ensureUserAndCompany(user: User): Promise<string | null> {
  const userPath = `users/${user.uid}`;
  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      const data = snap.data() as { activeCompanyId?: string };
      if (data.activeCompanyId) {
        return data.activeCompanyId;
      }
    } else {
      await setDoc(userRef, {
        uid: user.uid,
        email: (user.email || `${user.uid}@local.user`).slice(0, 200),
        displayName: (user.displayName || user.email || 'مدير النظام').slice(0, 120),
        activeCompanyId: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }
}

export async function createCompanyWithDefaults(params: {
  user: User;
  name: string;
  branchName: string;
  activity: BusinessActivityId;
  currencyCode: string;
  taxRate: number;
  invoicePrefix: string;
  fiscalYear: string;
  taxId?: string;
  phone?: string;
  address?: string;
}): Promise<string> {
  const { user } = params;
  const companyId = makeSafeId('co');
  const companyRef = doc(db, 'companies', companyId);

  try {
    // Step 1: Create company doc first so subcollection security rule get() sees it
    await setDoc(
      companyRef,
      stripUndefined({
        id: companyId,
        ownerUid: user.uid,
        name: params.name.trim().slice(0, 100),
        branchName: params.branchName.trim().slice(0, 80),
        activity: params.activity,
        currencyCode: params.currencyCode.slice(0, 6),
        taxRate: Math.max(0, Math.min(100, params.taxRate)),
        invoicePrefix: (params.invoicePrefix.trim() || 'INV').slice(0, 12),
        nextDocNumber: 1,
        nextVoucherNumber: 1,
        nextJournalNumber: 1,
        fiscalYear: params.fiscalYear.trim().slice(0, 12) || String(new Date().getFullYear()),
        taxId: params.taxId?.trim().slice(0, 40) || undefined,
        phone: params.phone?.trim().slice(0, 40) || undefined,
        address: params.address?.trim().slice(0, 200) || undefined,
        defaultTemplateId: 'royal-executive',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );

    // Step 2: Seed core chart of accounts in a single writeBatch + update activeCompanyId
    const batch = writeBatch(db);
    for (const acc of DEFAULT_CHART_OF_ACCOUNTS) {
      const accRef = doc(db, 'companies', companyId, 'accounts', acc.id);
      batch.set(accRef, {
        id: acc.id,
        companyId,
        ownerUid: user.uid,
        code: acc.code,
        name: acc.name,
        type: acc.type,
        nature: acc.nature,
        parentCode: acc.parentCode,
        isSystem: acc.isSystem,
        isCashOrBank: acc.isCashOrBank,
        openingBalance: 0,
        balance: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const logId = makeSafeId('log');
    batch.set(doc(db, 'companies', companyId, 'auditLogs', logId), {
      id: logId,
      companyId,
      ownerUid: user.uid,
      action: 'company_created',
      entityType: 'company',
      entityId: companyId,
      summary: `تأسيس الشركة: ${params.name.trim().slice(0, 80)}`,
      actorEmail: (user.email || '').slice(0, 200),
      createdAt: serverTimestamp(),
    });

    batch.update(doc(db, 'users', user.uid), {
      activeCompanyId: companyId,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return companyId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `companies/${companyId}`);
  }
}

export async function loadWorkspaceData(
  user: User,
  companyId: string,
): Promise<ErpWorkspaceData> {
  try {
    const compSnap = await getDoc(doc(db, 'companies', companyId));
    if (!compSnap.exists()) {
      return {
        company: null,
        accounts: [],
        contacts: [],
        products: [],
        documents: [],
        vouchers: [],
        journalEntries: [],
        auditLogs: [],
      };
    }

    const ownerFilter = where('ownerUid', '==', user.uid);
    const [accSnap, conSnap, prodSnap, docSnap, vchSnap, jnlSnap, logSnap] = await Promise.all([
      getDocs(query(collection(db, 'companies', companyId, 'accounts'), ownerFilter, limit(QUERY_CAP))),
      getDocs(query(collection(db, 'companies', companyId, 'contacts'), ownerFilter, limit(QUERY_CAP))),
      getDocs(query(collection(db, 'companies', companyId, 'products'), ownerFilter, limit(QUERY_CAP))),
      getDocs(query(collection(db, 'companies', companyId, 'documents'), ownerFilter, limit(QUERY_CAP))),
      getDocs(query(collection(db, 'companies', companyId, 'vouchers'), ownerFilter, limit(QUERY_CAP))),
      getDocs(query(collection(db, 'companies', companyId, 'journalEntries'), ownerFilter, limit(QUERY_CAP))),
      getDocs(query(collection(db, 'companies', companyId, 'auditLogs'), ownerFilter, limit(60))),
    ]);

    const accounts = accSnap.docs
      .map((d) => d.data() as AccountRecord)
      .sort((a, b) => a.code.localeCompare(b.code));
    const contacts = conSnap.docs
      .map((d) => d.data() as ContactRecord)
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    const products = prodSnap.docs
      .map((d) => d.data() as ProductRecord)
      .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    const documents = docSnap.docs
      .map((d) => d.data() as CommercialDocumentRecord)
      .sort((a, b) => b.date.localeCompare(a.date) || b.docNumber.localeCompare(a.docNumber));
    const vouchers = vchSnap.docs
      .map((d) => d.data() as VoucherRecord)
      .sort((a, b) => b.date.localeCompare(a.date) || b.voucherNumber.localeCompare(a.voucherNumber));
    const journalEntries = jnlSnap.docs
      .map((d) => d.data() as JournalEntryRecord)
      .sort((a, b) => b.date.localeCompare(a.date) || b.entryNumber.localeCompare(a.entryNumber));
    const auditLogs = logSnap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const ts = data.createdAt as { toDate?: () => Date } | undefined;
      return {
        id: String(data.id || d.id),
        companyId: String(data.companyId || companyId),
        ownerUid: String(data.ownerUid || user.uid),
        action: String(data.action || ''),
        entityType: String(data.entityType || ''),
        entityId: data.entityId ? String(data.entityId) : undefined,
        summary: String(data.summary || ''),
        actorEmail: data.actorEmail ? String(data.actorEmail) : undefined,
        createdAtIso: ts?.toDate ? ts.toDate().toISOString() : undefined,
      } satisfies AuditLogRecord;
    });

    return {
      company: compSnap.data() as CompanyRecord,
      accounts,
      contacts,
      products,
      documents,
      vouchers,
      journalEntries,
      auditLogs,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, `companies/${companyId}`);
  }
}

export async function updateCompanyProfile(
  companyId: string,
  patch: Partial<Pick<CompanyRecord, 'name' | 'branchName' | 'activity' | 'currencyCode' | 'taxRate' | 'invoicePrefix' | 'fiscalYear' | 'taxId' | 'address' | 'phone' | 'defaultTemplateId' | 'lastBackupAt'>>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'companies', companyId), {
      ...stripUndefined(patch),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `companies/${companyId}`);
  }
}

export async function saveAccount(params: {
  user: User;
  companyId: string;
  existingId?: string;
  code: string;
  name: string;
  type: AccountType;
  nature: AccountNature;
  parentCode?: string;
  isCashOrBank: boolean;
  openingBalance: number;
}): Promise<string> {
  const { user, companyId } = params;
  const accountId = params.existingId || makeSafeId('acc');
  try {
    if (params.existingId) {
      await updateDoc(doc(db, 'companies', companyId, 'accounts', accountId), {
        name: params.name.trim().slice(0, 120),
        parentCode: params.parentCode?.trim().slice(0, 20) || '',
        isCashOrBank: params.isCashOrBank,
        updatedAt: serverTimestamp(),
      });
    } else {
      const opening = roundMoney(params.openingBalance);
      await setDoc(doc(db, 'companies', companyId, 'accounts', accountId), {
        id: accountId,
        companyId,
        ownerUid: user.uid,
        code: params.code.trim().slice(0, 20),
        name: params.name.trim().slice(0, 120),
        type: params.type,
        nature: params.nature,
        parentCode: params.parentCode?.trim().slice(0, 20) || '',
        isSystem: false,
        isCashOrBank: params.isCashOrBank,
        openingBalance: opening,
        balance: opening,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return accountId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `companies/${companyId}/accounts/${accountId}`);
  }
}

export async function deleteCustomAccount(companyId: string, accountId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'companies', companyId, 'accounts', accountId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `companies/${companyId}/accounts/${accountId}`);
  }
}

export async function saveContact(params: {
  user: User;
  companyId: string;
  existingId?: string;
  type: ContactType;
  name: string;
  phone?: string;
  email?: string;
  taxId?: string;
  address?: string;
  creditLimit: number;
  openingBalance: number;
  notes?: string;
}): Promise<string> {
  const { user, companyId } = params;
  const contactId = params.existingId || makeSafeId('con');
  try {
    if (params.existingId) {
      await updateDoc(
        doc(db, 'companies', companyId, 'contacts', contactId),
        stripUndefined({
          type: params.type,
          name: params.name.trim().slice(0, 120),
          phone: params.phone?.trim().slice(0, 40) || '',
          email: params.email?.trim().slice(0, 160) || '',
          taxId: params.taxId?.trim().slice(0, 40) || '',
          address: params.address?.trim().slice(0, 200) || '',
          creditLimit: Math.max(0, roundMoney(params.creditLimit)),
          notes: params.notes?.trim().slice(0, 400) || '',
          updatedAt: serverTimestamp(),
        }),
      );
    } else {
      const opening = roundMoney(params.openingBalance);
      await setDoc(
        doc(db, 'companies', companyId, 'contacts', contactId),
        stripUndefined({
          id: contactId,
          companyId,
          ownerUid: user.uid,
          type: params.type,
          name: params.name.trim().slice(0, 120),
          phone: params.phone?.trim().slice(0, 40) || '',
          email: params.email?.trim().slice(0, 160) || '',
          taxId: params.taxId?.trim().slice(0, 40) || '',
          address: params.address?.trim().slice(0, 200) || '',
          creditLimit: Math.max(0, roundMoney(params.creditLimit)),
          openingBalance: opening,
          balance: opening,
          notes: params.notes?.trim().slice(0, 400) || '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );
    }
    return contactId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `companies/${companyId}/contacts/${contactId}`);
  }
}

export async function deleteContact(companyId: string, contactId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'companies', companyId, 'contacts', contactId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `companies/${companyId}/contacts/${contactId}`);
  }
}

export async function saveProduct(params: {
  user: User;
  companyId: string;
  existingId?: string;
  sku?: string;
  barcode?: string;
  name: string;
  unit: string;
  category?: string;
  salePrice: number;
  costPrice: number;
  stockQty: number;
  reorderLevel: number;
  trackInventory: boolean;
}): Promise<string> {
  const { user, companyId } = params;
  const productId = params.existingId || makeSafeId('prd');
  try {
    const payload = stripUndefined({
      sku: params.sku?.trim().slice(0, 40) || '',
      barcode: params.barcode?.trim().slice(0, 64) || '',
      name: params.name.trim().slice(0, 120),
      unit: params.unit.trim().slice(0, 30) || 'قطعة',
      category: params.category?.trim().slice(0, 60) || '',
      salePrice: Math.max(0, roundMoney(params.salePrice)),
      costPrice: Math.max(0, roundMoney(params.costPrice)),
      stockQty: roundMoney(params.stockQty),
      reorderLevel: Math.max(0, roundMoney(params.reorderLevel)),
      trackInventory: params.trackInventory,
      updatedAt: serverTimestamp(),
    });
    if (params.existingId) {
      await updateDoc(doc(db, 'companies', companyId, 'products', productId), payload);
    } else {
      await setDoc(doc(db, 'companies', companyId, 'products', productId), {
        id: productId,
        companyId,
        ownerUid: user.uid,
        ...payload,
        createdAt: serverTimestamp(),
      });
    }
    return productId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `companies/${companyId}/products/${productId}`);
  }
}

export async function deleteProduct(companyId: string, productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'companies', companyId, 'products', productId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `companies/${companyId}/products/${productId}`);
  }
}

export async function issueCommercialDocument(params: {
  user: User;
  companyId: string;
  docType: DocumentType;
  date: string;
  dueDate?: string;
  contactId?: string;
  contactName?: string;
  contactTaxId?: string;
  currencyCode: string;
  taxRate: number;
  extraDiscount: number;
  paidNow: number;
  treasuryAccountId?: string;
  paymentMethod?: string;
  templateId?: string;
  notes?: string;
  terms?: string;
  lines: DocumentLine[];
  saveAsDraft?: boolean;
  convertedFromDocId?: string;
  idempotencyToken: string;
  accounts: AccountRecord[];
}): Promise<{ docId: string; docNumber: string; duplicate: boolean }> {
  const { user, companyId, docType, accounts } = params;
  const idemKey = makeIdempotencyKey('doc', params.idempotencyToken);
  const meta = DOCUMENT_TYPE_META[docType];
  const docId = makeSafeId('doc');
  const totals = computeDocumentTotals(params.lines, params.taxRate, params.extraDiscount);
  if (totals.lines.length === 0) {
    throw new Error('أضف بنداً واحداً على الأقل قبل حفظ المستند.');
  }

  try {
    const result = await runTransaction(db, async (tx) => {
      const idemRef = doc(db, 'companies', companyId, 'idempotency', idemKey);
      const idemSnap = await tx.get(idemRef);
      if (idemSnap.exists()) {
        const existing = idemSnap.data() as { resourceId: string };
        return { docId: existing.resourceId, docNumber: '', duplicate: true };
      }

      const compRef = doc(db, 'companies', companyId);
      const compSnap = await tx.get(compRef);
      if (!compSnap.exists()) throw new Error('لم يتم العثور على بيانات الشركة.');
      const compData = compSnap.data() as CompanyRecord;
      const docNumber = formatSequentialCode(
        docType === 'sales_invoice' ? compData.invoicePrefix || meta.prefix : meta.prefix,
        compData.nextDocNumber,
      );

      let nextJournalNumber = compData.nextJournalNumber;
      let linkedJournalId: string | undefined;

      const shouldPost = !params.saveAsDraft && meta.postsAccounting && totals.totalAmount > 0;
      const clampedPaid = shouldPost
        ? roundMoney(Math.max(0, Math.min(totals.totalAmount, params.paidNow)))
        : 0;
      const remainingAmount = roundMoney(totals.totalAmount - clampedPaid);
      const status = params.saveAsDraft
        ? 'draft'
        : meta.postsAccounting
          ? remainingAmount <= 0.005
            ? 'paid'
            : clampedPaid > 0
              ? 'partial'
              : 'issued'
          : 'issued';

      // Read affected accounts/products/contact before any writes
      const journalPlan = shouldPost
        ? buildDocumentJournalLines({
            docType,
            docNumber,
            subtotal: totals.subtotal,
            discountAmount: totals.discountAmount,
            taxAmount: totals.taxAmount,
            totalAmount: totals.totalAmount,
            paidNow: clampedPaid,
            totalCost: totals.totalCost,
            accounts,
            treasuryAccountId: params.treasuryAccountId,
          })
        : null;

      const accountDeltas = new Map<string, number>();
      if (journalPlan) {
        for (const jl of journalPlan.lines) {
          const acc = accounts.find((a) => a.id === jl.accountId);
          if (!acc) continue;
          const delta = computeAccountBalanceDelta(acc.nature, jl.debit, jl.credit);
          accountDeltas.set(acc.id, roundMoney((accountDeltas.get(acc.id) || 0) + delta));
        }
      }

      const accSnapshots = new Map<string, AccountRecord>();
      for (const accId of accountDeltas.keys()) {
        const s = await tx.get(doc(db, 'companies', companyId, 'accounts', accId));
        if (s.exists()) accSnapshots.set(accId, s.data() as AccountRecord);
      }

      const productDeltas = new Map<string, number>();
      if (!params.saveAsDraft && meta.inventoryDirection !== 0) {
        for (const line of totals.lines) {
          if (line.productId && line.trackInventory) {
            productDeltas.set(
              line.productId,
              roundMoney((productDeltas.get(line.productId) || 0) + line.qty * meta.inventoryDirection),
            );
          }
        }
      }
      const prodSnapshots = new Map<string, ProductRecord>();
      for (const pid of productDeltas.keys()) {
        const s = await tx.get(doc(db, 'companies', companyId, 'products', pid));
        if (s.exists()) prodSnapshots.set(pid, s.data() as ProductRecord);
      }

      let contactSnap: ContactRecord | null = null;
      if (shouldPost && params.contactId && journalPlan && journalPlan.contactBalanceDelta !== 0) {
        const cs = await tx.get(doc(db, 'companies', companyId, 'contacts', params.contactId));
        if (cs.exists()) contactSnap = cs.data() as ContactRecord;
      }

      // Atomic writes
      tx.set(idemRef, {
        key: idemKey,
        companyId,
        ownerUid: user.uid,
        resourceType: 'document',
        resourceId: docId,
        createdAt: serverTimestamp(),
      });

      if (journalPlan) {
        linkedJournalId = makeSafeId('jnl');
        const entryNumber = formatSequentialCode('JNL', nextJournalNumber);
        nextJournalNumber += 1;
        tx.set(doc(db, 'companies', companyId, 'journalEntries', linkedJournalId), {
          id: linkedJournalId,
          companyId,
          ownerUid: user.uid,
          entryNumber,
          date: params.date,
          memo: `${meta.label} رقم ${docNumber}${params.contactName ? ` — ${params.contactName}` : ''}`.slice(0, 500),
          sourceType: 'document',
          sourceId: docId,
          idempotencyKey: idemKey,
          lines: journalPlan.lines,
          totalDebit: journalPlan.totalDebit,
          totalCredit: journalPlan.totalCredit,
          status: 'posted',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        for (const [accId, delta] of accountDeltas.entries()) {
          const cur = accSnapshots.get(accId);
          if (!cur) continue;
          tx.update(doc(db, 'companies', companyId, 'accounts', accId), {
            balance: roundMoney(cur.balance + delta),
            updatedAt: serverTimestamp(),
          });
        }

        if (contactSnap) {
          tx.update(doc(db, 'companies', companyId, 'contacts', contactSnap.id), {
            balance: roundMoney(contactSnap.balance + journalPlan.contactBalanceDelta),
            updatedAt: serverTimestamp(),
          });
        }
      }

      for (const [pid, delta] of productDeltas.entries()) {
        const cur = prodSnapshots.get(pid);
        if (!cur) continue;
        tx.update(doc(db, 'companies', companyId, 'products', pid), {
          stockQty: roundMoney(cur.stockQty + delta),
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(
        doc(db, 'companies', companyId, 'documents', docId),
        stripUndefined({
          id: docId,
          companyId,
          ownerUid: user.uid,
          docType,
          docNumber,
          date: params.date,
          dueDate: params.dueDate || params.date,
          status,
          contactId: params.contactId || '',
          contactName: params.contactName?.slice(0, 120) || '',
          contactTaxId: params.contactTaxId?.slice(0, 40) || '',
          currencyCode: params.currencyCode.slice(0, 6),
          taxRate: Math.max(0, Math.min(100, params.taxRate)),
          discountAmount: totals.discountAmount,
          subtotal: totals.subtotal,
          taxAmount: totals.taxAmount,
          totalAmount: totals.totalAmount,
          paidAmount: clampedPaid,
          remainingAmount,
          templateId: params.templateId || 'royal-executive',
          paymentMethod: params.paymentMethod || 'نقدي',
          treasuryAccountId: params.treasuryAccountId || SYSTEM_ACCOUNT_IDS.cash,
          notes: params.notes?.trim().slice(0, 800) || '',
          terms: params.terms?.trim().slice(0, 800) || '',
          lines: totals.lines.slice(0, 50),
          idempotencyKey: idemKey,
          linkedJournalId: linkedJournalId || '',
          convertedFromDocId: params.convertedFromDocId || '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );

      if (params.convertedFromDocId) {
        tx.update(doc(db, 'companies', companyId, 'documents', params.convertedFromDocId), {
          status: 'converted',
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(compRef, {
        nextDocNumber: compData.nextDocNumber + 1,
        nextJournalNumber,
        updatedAt: serverTimestamp(),
      });

      const logId = makeSafeId('log');
      tx.set(doc(db, 'companies', companyId, 'auditLogs', logId), {
        id: logId,
        companyId,
        ownerUid: user.uid,
        action: params.saveAsDraft ? 'document_draft_saved' : 'document_issued',
        entityType: 'document',
        entityId: docId,
        summary: `${meta.label} رقم ${docNumber} بمبلغ ${totals.totalAmount}`,
        actorEmail: (user.email || '').slice(0, 200),
        createdAt: serverTimestamp(),
      });

      return { docId, docNumber, duplicate: false };
    });

    return result;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `companies/${companyId}/documents`);
  }
}

export async function postVoucher(params: {
  user: User;
  companyId: string;
  voucherType: VoucherType;
  date: string;
  amount: number;
  currencyCode: string;
  paymentMethod?: string;
  treasuryAccount: AccountRecord;
  counterAccount: AccountRecord;
  contactId?: string;
  contactName?: string;
  linkedDocId?: string;
  linkedDocNumber?: string;
  memo?: string;
  idempotencyToken: string;
}): Promise<{ voucherId: string; voucherNumber: string; duplicate: boolean }> {
  const { user, companyId, voucherType, treasuryAccount, counterAccount } = params;
  const amount = roundMoney(params.amount);
  if (amount <= 0) throw new Error('يجب أن يكون مبلغ السند أكبر من صفر.');
  if (treasuryAccount.id === counterAccount.id) {
    throw new Error('يجب اختيار حساب مقابل مختلف عن حساب الخزينة أو البنك.');
  }
  const idemKey = makeIdempotencyKey('vch', params.idempotencyToken);
  const voucherId = makeSafeId('vch');
  const journalId = makeSafeId('jnl');

  try {
    return await runTransaction(db, async (tx) => {
      const idemRef = doc(db, 'companies', companyId, 'idempotency', idemKey);
      const idemSnap = await tx.get(idemRef);
      if (idemSnap.exists()) {
        return { voucherId: (idemSnap.data() as { resourceId: string }).resourceId, voucherNumber: '', duplicate: true };
      }

      const compRef = doc(db, 'companies', companyId);
      const compSnap = await tx.get(compRef);
      if (!compSnap.exists()) throw new Error('لم يتم العثور على بيانات الشركة.');
      const compData = compSnap.data() as CompanyRecord;
      const voucherNumber = formatSequentialCode(voucherType === 'receipt' ? 'RV' : 'PV', compData.nextVoucherNumber);
      const entryNumber = formatSequentialCode('JNL', compData.nextJournalNumber);

      const tSnap = await tx.get(doc(db, 'companies', companyId, 'accounts', treasuryAccount.id));
      const cSnap = await tx.get(doc(db, 'companies', companyId, 'accounts', counterAccount.id));
      const tAcc = (tSnap.exists() ? tSnap.data() : treasuryAccount) as AccountRecord;
      const cAcc = (cSnap.exists() ? cSnap.data() : counterAccount) as AccountRecord;

      const plan = buildVoucherJournalLines({
        voucherType,
        voucherNumber,
        amount,
        treasuryAccount: tAcc,
        counterAccount: cAcc,
        memo: params.memo,
      });

      let contactSnap: ContactRecord | null = null;
      if (params.contactId) {
        const cs = await tx.get(doc(db, 'companies', companyId, 'contacts', params.contactId));
        if (cs.exists()) contactSnap = cs.data() as ContactRecord;
      }

      let linkedDocSnap: CommercialDocumentRecord | null = null;
      if (params.linkedDocId) {
        const ds = await tx.get(doc(db, 'companies', companyId, 'documents', params.linkedDocId));
        if (ds.exists()) linkedDocSnap = ds.data() as CommercialDocumentRecord;
      }

      // Atomic Writes
      tx.set(idemRef, {
        key: idemKey,
        companyId,
        ownerUid: user.uid,
        resourceType: 'voucher',
        resourceId: voucherId,
        createdAt: serverTimestamp(),
      });

      tx.set(doc(db, 'companies', companyId, 'journalEntries', journalId), {
        id: journalId,
        companyId,
        ownerUid: user.uid,
        entryNumber,
        date: params.date,
        memo: (params.memo || `${voucherType === 'receipt' ? 'سند قبض' : 'سند صرف'} ${voucherNumber}`).slice(0, 500),
        sourceType: 'voucher',
        sourceId: voucherId,
        idempotencyKey: idemKey,
        lines: plan.lines,
        totalDebit: plan.totalDebit,
        totalCredit: plan.totalCredit,
        status: 'posted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      for (const jl of plan.lines) {
        const target = jl.accountId === tAcc.id ? tAcc : cAcc;
        const delta = computeAccountBalanceDelta(target.nature, jl.debit, jl.credit);
        tx.update(doc(db, 'companies', companyId, 'accounts', target.id), {
          balance: roundMoney(target.balance + delta),
          updatedAt: serverTimestamp(),
        });
      }

      if (contactSnap) {
        const contactDelta =
          contactSnap.type === 'supplier'
            ? voucherType === 'receipt'
              ? amount
              : -amount
            : voucherType === 'receipt'
              ? -amount
              : amount;
        tx.update(doc(db, 'companies', companyId, 'contacts', contactSnap.id), {
          balance: roundMoney(contactSnap.balance + contactDelta),
          updatedAt: serverTimestamp(),
        });
      }

      if (linkedDocSnap && linkedDocSnap.status !== 'cancelled') {
        const nextPaid = roundMoney(Math.min(linkedDocSnap.totalAmount, linkedDocSnap.paidAmount + amount));
        const nextRem = roundMoney(Math.max(0, linkedDocSnap.totalAmount - nextPaid));
        const nextStatus = nextRem <= 0.005 ? 'paid' : nextPaid > 0 ? 'partial' : 'issued';
        tx.update(doc(db, 'companies', companyId, 'documents', linkedDocSnap.id), {
          paidAmount: nextPaid,
          remainingAmount: nextRem,
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }

      tx.set(
        doc(db, 'companies', companyId, 'vouchers', voucherId),
        stripUndefined({
          id: voucherId,
          companyId,
          ownerUid: user.uid,
          voucherType,
          voucherNumber,
          date: params.date,
          amount,
          currencyCode: params.currencyCode.slice(0, 6),
          paymentMethod: params.paymentMethod || 'نقدي',
          treasuryAccountId: tAcc.id,
          treasuryAccountName: tAcc.name,
          counterAccountId: cAcc.id,
          counterAccountName: cAcc.name,
          contactId: params.contactId || '',
          contactName: params.contactName?.slice(0, 120) || '',
          linkedDocId: params.linkedDocId || '',
          linkedDocNumber: params.linkedDocNumber || '',
          memo: params.memo?.trim().slice(0, 400) || '',
          status: 'posted',
          idempotencyKey: idemKey,
          linkedJournalId: journalId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }),
      );

      tx.update(compRef, {
        nextVoucherNumber: compData.nextVoucherNumber + 1,
        nextJournalNumber: compData.nextJournalNumber + 1,
        updatedAt: serverTimestamp(),
      });

      const logId = makeSafeId('log');
      tx.set(doc(db, 'companies', companyId, 'auditLogs', logId), {
        id: logId,
        companyId,
        ownerUid: user.uid,
        action: voucherType === 'receipt' ? 'receipt_voucher_posted' : 'payment_voucher_posted',
        entityType: 'voucher',
        entityId: voucherId,
        summary: `${voucherType === 'receipt' ? 'سند قبض' : 'سند صرف'} ${voucherNumber} بمبلغ ${amount}`,
        actorEmail: (user.email || '').slice(0, 200),
        createdAt: serverTimestamp(),
      });

      return { voucherId, voucherNumber, duplicate: false };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `companies/${companyId}/vouchers`);
  }
}

export async function postManualJournalEntry(params: {
  user: User;
  companyId: string;
  date: string;
  memo: string;
  lines: JournalLineRecord[];
  sourceType?: 'manual' | 'opening' | 'closing';
  idempotencyToken: string;
}): Promise<{ entryId: string; entryNumber: string; duplicate: boolean }> {
  const { user, companyId, lines } = params;
  const totalDebit = roundMoney(lines.reduce((s, l) => s + l.debit, 0));
  const totalCredit = roundMoney(lines.reduce((s, l) => s + l.credit, 0));
  if (lines.length < 2 || totalDebit <= 0 || Math.abs(totalDebit - totalCredit) > 0.001) {
    throw new Error('لا يمكن ترحيل قيد غير متوازن أو ناقص الأطراف.');
  }

  const idemKey = makeIdempotencyKey('jnl', params.idempotencyToken);
  const entryId = makeSafeId('jnl');

  try {
    return await runTransaction(db, async (tx) => {
      const idemRef = doc(db, 'companies', companyId, 'idempotency', idemKey);
      const idemSnap = await tx.get(idemRef);
      if (idemSnap.exists()) {
        return { entryId: (idemSnap.data() as { resourceId: string }).resourceId, entryNumber: '', duplicate: true };
      }

      const compRef = doc(db, 'companies', companyId);
      const compSnap = await tx.get(compRef);
      if (!compSnap.exists()) throw new Error('لم يتم العثور على بيانات الشركة.');
      const compData = compSnap.data() as CompanyRecord;
      const entryNumber = formatSequentialCode('JNL', compData.nextJournalNumber);

      const deltas = new Map<string, number>();
      const accSnaps = new Map<string, AccountRecord>();
      for (const l of lines) {
        if (!accSnaps.has(l.accountId)) {
          const s = await tx.get(doc(db, 'companies', companyId, 'accounts', l.accountId));
          if (s.exists()) accSnaps.set(l.accountId, s.data() as AccountRecord);
        }
        const acc = accSnaps.get(l.accountId);
        if (!acc) continue;
        const d = computeAccountBalanceDelta(acc.nature, l.debit, l.credit);
        deltas.set(l.accountId, roundMoney((deltas.get(l.accountId) || 0) + d));
      }

      tx.set(idemRef, {
        key: idemKey,
        companyId,
        ownerUid: user.uid,
        resourceType: 'journal',
        resourceId: entryId,
        createdAt: serverTimestamp(),
      });

      tx.set(doc(db, 'companies', companyId, 'journalEntries', entryId), {
        id: entryId,
        companyId,
        ownerUid: user.uid,
        entryNumber,
        date: params.date,
        memo: params.memo.trim().slice(0, 500),
        sourceType: params.sourceType || 'manual',
        sourceId: '',
        idempotencyKey: idemKey,
        lines: lines.slice(0, 50),
        totalDebit,
        totalCredit,
        status: 'posted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      for (const [accId, delta] of deltas.entries()) {
        const acc = accSnaps.get(accId);
        if (!acc) continue;
        tx.update(doc(db, 'companies', companyId, 'accounts', accId), {
          balance: roundMoney(acc.balance + delta),
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(compRef, {
        nextJournalNumber: compData.nextJournalNumber + 1,
        updatedAt: serverTimestamp(),
      });

      const logId = makeSafeId('log');
      tx.set(doc(db, 'companies', companyId, 'auditLogs', logId), {
        id: logId,
        companyId,
        ownerUid: user.uid,
        action: 'journal_posted',
        entityType: 'journal',
        entityId: entryId,
        summary: `ترحيل قيد ${entryNumber} بقيمة ${totalDebit}`,
        actorEmail: (user.email || '').slice(0, 200),
        createdAt: serverTimestamp(),
      });

      return { entryId, entryNumber, duplicate: false };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `companies/${companyId}/journalEntries`);
  }
}

export async function reverseJournalEntry(params: {
  user: User;
  companyId: string;
  entry: JournalEntryRecord;
  date: string;
}): Promise<string> {
  const { user, companyId, entry } = params;
  if (entry.status !== 'posted') {
    throw new Error('هذا القيد معكوس مسبقاً.');
  }
  const revId = makeSafeId('jnl');
  const revPlan = buildReversalJournalLines(entry);
  const idemKey = makeIdempotencyKey('rev', entry.id);

  try {
    await runTransaction(db, async (tx) => {
      const origRef = doc(db, 'companies', companyId, 'journalEntries', entry.id);
      const origSnap = await tx.get(origRef);
      if (!origSnap.exists()) throw new Error('القيد غير موجود.');
      if ((origSnap.data() as JournalEntryRecord).status !== 'posted') {
        throw new Error('القيد معكوس مسبقاً.');
      }

      const compRef = doc(db, 'companies', companyId);
      const compSnap = await tx.get(compRef);
      if (!compSnap.exists()) throw new Error('الشركة غير موجودة.');
      const compData = compSnap.data() as CompanyRecord;
      const entryNumber = formatSequentialCode('REV', compData.nextJournalNumber);

      const deltas = new Map<string, number>();
      const accSnaps = new Map<string, AccountRecord>();
      for (const l of revPlan.lines) {
        if (!accSnaps.has(l.accountId)) {
          const s = await tx.get(doc(db, 'companies', companyId, 'accounts', l.accountId));
          if (s.exists()) accSnaps.set(l.accountId, s.data() as AccountRecord);
        }
        const acc = accSnaps.get(l.accountId);
        if (!acc) continue;
        deltas.set(l.accountId, roundMoney((deltas.get(l.accountId) || 0) + computeAccountBalanceDelta(acc.nature, l.debit, l.credit)));
      }

      tx.set(doc(db, 'companies', companyId, 'journalEntries', revId), {
        id: revId,
        companyId,
        ownerUid: user.uid,
        entryNumber,
        date: params.date,
        memo: `قيد عكسي للقيد ${entry.entryNumber}`,
        sourceType: 'reversal',
        sourceId: entry.id,
        reversalOfId: entry.id,
        idempotencyKey: idemKey,
        lines: revPlan.lines,
        totalDebit: revPlan.totalDebit,
        totalCredit: revPlan.totalCredit,
        status: 'posted',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      tx.update(origRef, {
        status: 'reversed',
        reversedByEntryId: revId,
        updatedAt: serverTimestamp(),
      });

      for (const [accId, delta] of deltas.entries()) {
        const acc = accSnaps.get(accId);
        if (!acc) continue;
        tx.update(doc(db, 'companies', companyId, 'accounts', accId), {
          balance: roundMoney(acc.balance + delta),
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(compRef, {
        nextJournalNumber: compData.nextJournalNumber + 1,
        updatedAt: serverTimestamp(),
      });

      const logId = makeSafeId('log');
      tx.set(doc(db, 'companies', companyId, 'auditLogs', logId), {
        id: logId,
        companyId,
        ownerUid: user.uid,
        action: 'journal_reversed',
        entityType: 'journal',
        entityId: revId,
        summary: `عكس القيد ${entry.entryNumber} بالقيد ${entryNumber}`,
        actorEmail: (user.email || '').slice(0, 200),
        createdAt: serverTimestamp(),
      });
    });
    return revId;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `companies/${companyId}/journalEntries/${entry.id}`);
  }
}

export async function runFiscalClosing(params: {
  user: User;
  companyId: string;
  accounts: AccountRecord[];
  date: string;
}): Promise<{ entryNumber: string; netProfit: number }> {
  const closing = buildClosingJournalLines(params.accounts);
  if (!closing) {
    throw new Error('لا توجد أرصدة إيرادات أو مصروفات مفتوحة لإقفالها.');
  }
  const res = await postManualJournalEntry({
    user: params.user,
    companyId: params.companyId,
    date: params.date,
    memo: `قيد إقفال الحسابات الختامية — ${params.date}`,
    lines: closing.lines,
    sourceType: 'closing',
    idempotencyToken: `close_${params.date}_${Date.now()}`,
  });
  return { entryNumber: res.entryNumber, netProfit: closing.netProfit };
}

export async function deleteDraftDocument(companyId: string, docId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'companies', companyId, 'documents', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `companies/${companyId}/documents/${docId}`);
  }
}

export async function restoreWorkspaceFromBackup(params: {
  user: User;
  companyId: string;
  snapshot: ErpWorkspaceData;
}): Promise<void> {
  const { user, companyId, snapshot } = params;
  try {
    const batch = writeBatch(db);
    const putCollection = <T extends { id: string }>(name: string, rows: T[]) => {
      for (const row of rows.slice(0, 120)) {
        const cleanId = row.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
        if (!cleanId) continue;
        batch.set(
          doc(db, 'companies', companyId, name, cleanId),
          stripUndefined({
            ...(row as unknown as Record<string, unknown>),
            id: cleanId,
            companyId,
            ownerUid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
        );
      }
    };
    putCollection('accounts', snapshot.accounts || []);
    putCollection('contacts', snapshot.contacts || []);
    putCollection('products', snapshot.products || []);
    putCollection('documents', snapshot.documents || []);
    putCollection('vouchers', snapshot.vouchers || []);
    putCollection('journalEntries', snapshot.journalEntries || []);

    const logId = makeSafeId('log');
    batch.set(doc(db, 'companies', companyId, 'auditLogs', logId), {
      id: logId,
      companyId,
      ownerUid: user.uid,
      action: 'backup_restored',
      entityType: 'company',
      entityId: companyId,
      summary: 'استعادة نسخة احتياطية من Google Drive',
      actorEmail: (user.email || '').slice(0, 200),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `companies/${companyId}`);
  }
}
