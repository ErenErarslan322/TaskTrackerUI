import { Component, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { SignalrService } from '../core/realtime/signalr.service';
import { TeamService } from '../features/teams/team.service';
import { TaskService } from '../features/tasks/task.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  template: `
    <aside class="sidebar" style="height: 100%;" (click)="onSidebarClick($event)">
      <a routerLink="/home" class="logo-container" aria-label="TaskTracker+ ana sayfa">
        <span class="logo-icon" aria-hidden="true"></span>
        <h2>TaskTracker<span>+</span></h2>
      </a>
      
      <nav class="nav-menu">
        <a routerLink="/home" routerLinkActive="active" class="nav-item">
          <span class="icon"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m3 10 9-7 9 7v10H3V10Z"/><path d="M9 20v-7h6v7"/></svg></span> Ana Sayfa
        </a>
        <button *ngIf="teamService.myTeams().length; else personalTasks" type="button" class="nav-item nav-button"
          [class.active]="isTasksPage" [attr.aria-expanded]="tasksExpanded" aria-controls="task-scopes"
          (click)="tasksExpanded = !tasksExpanded">
          <span class="icon"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="m7 12 3 3 7-7"/></svg></span> Görevler <span class="nav-chevron" aria-hidden="true">{{ tasksExpanded ? '▾' : '▸' }}</span>
        </button>
        <ng-template #personalTasks>
          <a routerLink="/tasks" routerLinkActive="active" class="nav-item" (click)="taskService.setScope('personal')">
            <span class="icon"><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="m7 12 3 3 7-7"/></svg></span> Görevler
          </a>
        </ng-template>
        <div *ngIf="tasksExpanded && teamService.myTeams().length" id="task-scopes" class="nav-submenu">
          <a routerLink="/tasks" class="nav-item" [class.active]="isTasksPage && taskService.selectedScope() === 'personal'"
            (click)="taskService.setScope('personal')">Kişisel</a>
          <a *ngFor="let team of teamService.myTeams()" routerLink="/tasks" class="nav-item"
            [class.active]="isTasksPage && taskService.selectedScope() === team.id" (click)="taskService.setScope(team.id)">
            {{ team.name }}
          </a>
        </div>
        <button *ngIf="teamService.myTeams().length; else personalDashboard" type="button" class="nav-item nav-button"
          [class.active]="isDashboardPage" [attr.aria-expanded]="dashboardExpanded" aria-controls="dashboard-scopes"
          (click)="dashboardExpanded = !dashboardExpanded">
          <span class="icon"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 20h18M5 16v-5h4v5m2 0V5h4v11m2 0V9h4v7"/></svg></span> Takip Paneli <span class="nav-chevron" aria-hidden="true">{{ dashboardExpanded ? '▾' : '▸' }}</span>
        </button>
        <ng-template #personalDashboard>
          <a routerLink="/dashboard" routerLinkActive="active" class="nav-item" (click)="taskService.setScope('personal')">
            <span class="icon"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 20h18M5 16v-5h4v5m2 0V5h4v11m2 0V9h4v7"/></svg></span> Takip Paneli
          </a>
        </ng-template>
        <div *ngIf="dashboardExpanded && teamService.myTeams().length" id="dashboard-scopes" class="nav-submenu">
          <a routerLink="/dashboard" class="nav-item" [class.active]="isDashboardPage && taskService.selectedScope() === 'personal'"
            (click)="taskService.setScope('personal')">Kişisel</a>
          <a *ngFor="let team of teamService.myTeams()" routerLink="/dashboard" class="nav-item"
            [class.active]="isDashboardPage && taskService.selectedScope() === team.id" (click)="taskService.setScope(team.id)">
            {{ team.name }}
          </a>
        </div>
        <a routerLink="/messages" routerLinkActive="active" class="nav-item" style="justify-content: space-between;">
          <span style="display: flex; align-items: center; gap: 12px;">
            <span class="icon"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M20 11a8 8 0 0 1-8 8H4l2-4a8 8 0 1 1 14-4Z"/></svg></span> Mesajlar
          </span>
          <span *ngIf="signalrService.totalUnreadCount() > 0" class="unread-badge">
            {{ signalrService.totalUnreadCount() }}
          </span>
        </a>
        <a routerLink="/members" routerLinkActive="active" class="nav-item">
          <span class="icon"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2H3ZM16 5a3 3 0 0 1 0 6m1 3a5 5 0 0 1 4 5v1h-3"/></svg></span> Üyeler
        </a>
        <a routerLink="/settings" routerLinkActive="active" class="nav-item">
          <span class="icon"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 6h9m4 0h3M4 12h3m4 0h9M4 18h9m4 0h3"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="15" cy="18" r="2"/></svg></span> Ayarlar
        </a>
      </nav>

      <div class="recent-activity">
        <h3>Son Aktiviteler</h3>
        <div class="activity-item">
          <div class="dot green"></div>
          <p>Sisteme başarıyla giriş yaptınız.<br><span>Bugün</span></p>
        </div>
      </div>

      <div class="sidebar-bottom">
        <a routerLink="/help" routerLinkActive="active" class="nav-item">
          <span class="icon"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/></svg></span> Yardım & Bilgi
        </a>
        <a href="javascript:void(0)" (click)="logoutClick.emit()" class="nav-item text-danger">
          <span class="icon"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4m4-12 4 4-4 4m4-4H8"/></svg></span> Çıkış Yap
        </a>
      </div>
    </aside>
  `
})
export class SidebarComponent {
  @Output() logoutClick = new EventEmitter<void>();
  @Output() navigationClick = new EventEmitter<void>();
  tasksExpanded = false;
  dashboardExpanded = false;

  get isTasksPage(): boolean {
    return this.router.url.split('?')[0] === '/tasks';
  }

  get isDashboardPage(): boolean {
    return this.router.url.split('?')[0] === '/dashboard';
  }

  onSidebarClick(event: MouseEvent) {
    if ((event.target as Element).closest('a[routerLink]')) this.navigationClick.emit();
  }

  constructor(public signalrService: SignalrService, public teamService: TeamService, public taskService: TaskService, private router: Router) {}
}
