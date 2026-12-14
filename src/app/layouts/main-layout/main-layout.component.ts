import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ROLES, UserRole } from '../../core/models/role.model';

interface NavItem {
  label: string;
  route: string;
  roles?: readonly UserRole[];
}

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
})
export class MainLayoutComponent {
  private readonly authService = inject(AuthService);

  readonly currentUser = this.authService.currentUser;
  readonly isSidebarOpen = signal(false);

  private readonly navItems: readonly NavItem[] = [
    { label: 'Dashboard', route: '/dashboard' },
    { label: 'Leads', route: '/leads' },
    { label: 'Customers', route: '/customers' },
    { label: 'Users', route: '/users', roles: [ROLES.ADMIN] },
    { label: 'My Profile', route: '/profile' },
  ];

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
    this.isSidebarOpen.update((open) => !open);
  }

  closeSidebar(): void {
    this.isSidebarOpen.set(false);
  }

  logout(): void {
    this.authService.logout();
  }
}
