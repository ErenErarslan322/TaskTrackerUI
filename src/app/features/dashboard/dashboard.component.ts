import { CommonModule } from '@angular/common';
import { Component, computed } from '@angular/core';
import { TaskItem } from '../tasks/task.model';
import { isTaskOverdue } from '../tasks/task-deadline';
import { TaskService } from '../tasks/task.service';
import { TeamService } from '../teams/team.service';
import { AuthService } from '../auth/auth.service';
import { normalizeSearchText, PageSearchService } from '../../core/search/page-search.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.component.html'
})
export class DashboardComponent {
  constructor(
    public taskService: TaskService,
    public teamService: TeamService,
    public authService: AuthService,
    private pageSearch: PageSearchService
  ) {}

  readonly scopeTasks = computed(() => {
    const scope = this.taskService.selectedScope();

    return this.taskService.visibleTasks().filter(task =>
      scope === 'personal' ? !task.teamId : task.teamId === scope
    );
  });

  readonly summary = computed(() => {
    const scope = this.taskService.selectedScope();
    const username = this.authService.currentUser().trim().toLowerCase();
    const tasks = this.scopeTasks().filter(task =>
      scope === 'personal' || task.assignedTo?.trim().toLowerCase() === username
    );
    return this.countTasks(tasks);
  });

  readonly memberStats = computed(() => {
    const scope = this.taskService.selectedScope();
    const team = this.teamService.myTeams().find(item => item.id === scope);

    if (!team) return [];

    return team.members.map(member => {
      const tasks = this.scopeTasks().filter(task =>
        task.assignedTo?.toLowerCase() === member.name.toLowerCase()
      );

      return {
        name: member.name,
        ...this.countTasks(tasks)
      };
    });
  });
  readonly filteredMemberStats = computed(() => {
  const query = this.pageSearch.queryFor('dashboard');

  return query
    ? this.memberStats().filter(member =>
        normalizeSearchText(member.name).includes(query)
      )
    : this.memberStats();
});

  selectScope(scope: string): void {
    this.taskService.setScope(scope);
  }

  private countTasks(tasks: TaskItem[]) {
    return {
      total: tasks.length,
      completed: tasks.filter(task => task.isCompleted).length,
      progressTotal: tasks.reduce((count, task) => count + 1 + (task.subTasks?.length ?? 0), 0),
      progressCompleted: tasks.reduce((count, task) => count + Number(task.isCompleted) + (task.subTasks?.filter(subTask => subTask.isCompleted).length ?? 0), 0),
      overdue: tasks.filter(task =>
        !task.isCompleted && isTaskOverdue(task.dueDate)
      ).length,
      pending: tasks.filter(task =>
        !task.isCompleted && !isTaskOverdue(task.dueDate)
      ).length
    };
  }
}
