import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationsService } from '../../features/notifications/services/notifications.service';
import { ROLES, UserRole } from '../../core/models/role.model';

interface NavItem {
  label: string;
  route: string;
  icon: | 'dashboard' | 'leads' | 'customers' | 'followUps' | 'tasks' | 'reports' | 'notifications' | 'users' | 'auditLogs' | 'settings' | 'profile';
  roles?: readonly UserRole[];
}

const SIDEBAR_COLLAPSED_KEY = 'crm_sidebar_collapsed';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
})
export class MainLayoutComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly notificationsService = inject(NotificationsService);
  private readonly router = inject(Router);

  readonly currentUser = this.authService.currentUser;
  readonly unreadCount = this.notificationsService.unreadCount;
  readonly isSidebarOpen = signal(false);
  readonly isSidebarCollapsed = signal(this.readCollapsedState());
  readonly isLogoutConfirmOpen = signal(false);

  private readonly navItems: readonly NavItem[] = [
    { label: 'Dashboard', route: '/dashboard', icon: 'dashboard' },
    { label: 'Leads', route: '/leads', icon: 'leads' },
    { label: 'Customers', route: '/customers', icon: 'customers' },
    { label: 'Follow-ups', route: '/follow-ups', icon: 'followUps' },
    { label: 'Tasks', route: '/tasks', icon: 'tasks' },
    { label: 'Reports', route: '/reports', icon: 'reports' },
    { label: 'Notifications', route: '/notifications', icon: 'notifications' },
    { label: 'Users', route: '/users', icon: 'users', roles: [ROLES.ADMIN] },
    { label: 'Audit Logs', route: '/audit-logs', icon: 'auditLogs', roles: [ROLES.ADMIN] },
    { label: 'Settings', route: '/settings', icon: 'settings', roles: [ROLES.ADMIN] },
    { label: 'My Profile', route: '/profile', icon: 'profile' },
  ];

  ngOnInit(): void {
    this.notificationsService.refreshUnreadCount();
    this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => this.notificationsService.refreshUnreadCount());
  }

  readonly visibleNavItems = computed(() => {
    const user = this.currentUser();
    if (!user) {
      return [];
    }
    return this.navItems.filter(
      (item) => !item.roles || item.roles.includes(user.role)
    );
  });

  toggleSidebar(): void {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      this.isSidebarOpen.update((open) => !open);
      return;
    }
    this.toggleSidebarCollapse();
  }

  toggleSidebarCollapse(): void {
    this.isSidebarCollapsed.update((collapsed) => {
      const next = !collapsed;
      this.saveCollapsedState(next);
      return next;
    });
  }

  closeSidebar(): void {
    this.isSidebarOpen.set(false);
  }

  private readCollapsedState(): boolean {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
    } catch {
      return false;
    }
  }

  private saveCollapsedState(collapsed: boolean): void {
    try {
      localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(collapsed));
    } catch {
      // Ignore storage failures
    }
  }

  openLogoutConfirm(): void {
    this.isLogoutConfirmOpen.set(true);
  }

  cancelLogout(): void {
    this.isLogoutConfirmOpen.set(false);
  }

  confirmLogout(): void {
    this.isLogoutConfirmOpen.set(false);
    this.authService.logout();
  }
}
