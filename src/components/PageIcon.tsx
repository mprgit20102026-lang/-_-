import {
  BarChart3,
  Building2,
  FileText,
  Landmark,
  LayoutDashboard,
  LockKeyhole,
  Package,
  Settings,
  Users,
} from 'lucide-react';
import type { PageId } from '../types/erp';

interface PageIconProps {
  page: PageId;
  className?: string;
}

export function PageIcon({ page, className = 'h-5 w-5' }: PageIconProps) {
  switch (page) {
    case 'dashboard':
      return <LayoutDashboard className={className} aria-hidden="true" />;
    case 'invoices':
      return <FileText className={className} aria-hidden="true" />;
    case 'accounting':
      return <Landmark className={className} aria-hidden="true" />;
    case 'inventory':
      return <Package className={className} aria-hidden="true" />;
    case 'contacts':
      return <Users className={className} aria-hidden="true" />;
    case 'reports':
      return <BarChart3 className={className} aria-hidden="true" />;
    case 'organization':
      return <Building2 className={className} aria-hidden="true" />;
    case 'account':
      return <LockKeyhole className={className} aria-hidden="true" />;
    case 'settings':
      return <Settings className={className} aria-hidden="true" />;
  }
}
