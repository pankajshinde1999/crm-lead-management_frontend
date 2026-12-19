export const REPORT_CATEGORIES = [
  'leads',
  'customers',
  'follow-ups',
  'tasks',
  'performance',
] as const;

export type ReportCategory = (typeof REPORT_CATEGORIES)[number];

export interface UpcomingFollowUpItem {
  id: string;
  title: string;
  entityType: string;
  followUpType: string;
  scheduledAt: string;
  status: string;
}

export interface UpcomingTaskItem {
  id: string;
  title: string;
  entityType: string;
  priority: string;
  dueDate: string | null;
  status: string;
}

export interface DashboardSummaryData {
  leads: {
    total: number;
    wonCount: number;
    pipelineValue: number;
    pendingDeletionRequests: number;
    byStatus: Record<string, number>;
  };
  customers: {
    total: number;
    activeCount: number;
    byStatus: Record<string, number>;
  };
  followUps: {
    total: number;
    pendingCount: number;
    completedCount: number;
    overdueCount: number;
  };
  tasks: {
    total: number;
    todoCount: number;
    inProgressCount: number;
    completedCount: number;
    overdueCount: number;
  };
  unreadNotifications: number;
  adminStats: {
    activeUsers: number;
    inactiveUsers: number;
    pendingDeletionRequests: number;
  } | null;
}

export interface DashboardSummaryResponse {
  success: boolean;
  scope: 'ALL' | 'OWN';
  summary: DashboardSummaryData;
  upcomingFollowUps: UpcomingFollowUpItem[];
  upcomingTasks: UpcomingTaskItem[];
}

export interface ReportResponse {
  success: boolean;
  category: ReportCategory;
  scope: 'ALL' | 'OWN';
  summary: Record<string, number>;
  breakdown: Record<string, Record<string, number>>;
  rows: Array<Record<string, unknown>>;
}
