export const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP'] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export interface CrmSettingsItem {
  id: string;
  companyName: string;
  supportEmail: string;
  defaultCurrency: SupportedCurrency;
  defaultPageSize: number;
  requireLeadDeletionApproval: boolean;
  allowBulkImport: boolean;
  allowCsvExport: boolean;
  notificationsEnabled: boolean;
  updatedBy: {
    id: string;
    name: string;
    username: string;
  } | null;
  updatedAt: string;
}

export interface UpdateCrmSettingsRequest {
  companyName?: string;
  supportEmail?: string;
  defaultCurrency?: SupportedCurrency;
  defaultPageSize?: number;
  requireLeadDeletionApproval?: boolean;
  allowBulkImport?: boolean;
  allowCsvExport?: boolean;
  notificationsEnabled?: boolean;
}

export interface CrmSettingsResponse {
  success: boolean;
  message?: string;
  settings: CrmSettingsItem;
}
