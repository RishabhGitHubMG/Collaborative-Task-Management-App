import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DragDropModule, CdkDragDrop } from '@angular/cdk/drag-drop';
import { Subscription } from 'rxjs';
import { TaskStore } from '../../state/task.store';
import { Task, User, ActivityLog } from '../../services/task.service';
import { TaskCardComponent } from '../task-card/task-card';
import { TaskDetailModalComponent } from '../task-detail/task-detail';
import { FiltersComponent } from '../filters/filters';

@Component({
  selector: 'app-board',
  standalone: true,
  imports: [
    CommonModule,
    DragDropModule,
    TaskCardComponent,
    TaskDetailModalComponent,
    FiltersComponent
  ],
  templateUrl: './board.html',
  styleUrls: ['./board.css']
})
export class BoardComponent implements OnInit, OnDestroy {
  onlineUsers: User[] = [];
  activityLogs: ActivityLog[] = [];

  // Categorized tasks
  todoTasks: Task[] = [];
  inProgressTasks: Task[] = [];
  reviewTasks: Task[] = [];
  doneTasks: Task[] = [];

  // Modal control: undefined = closed, null = new task, Task = editing task
  selectedTask: Task | null | undefined = undefined;

  showActivities = false;

  private sub = new Subscription();

  constructor(private store: TaskStore) {}

  ngOnInit() {
    // Load tasks/logs initially via HTTP
    this.store.loadInitialData();

    // Subscribe to online users list
    this.sub.add(
      this.store.onlineUsers$.subscribe(users => this.onlineUsers = users)
    );

    // Subscribe to activity logs
    this.sub.add(
      this.store.activities$.subscribe(logs => this.activityLogs = logs)
    );

    // Subscribe to task list changes reactively
    this.sub.add(
      this.store.filteredTasks$.subscribe(tasks => {
        this.todoTasks = tasks.filter(t => t.status === 'todo');
        this.inProgressTasks = tasks.filter(t => t.status === 'in_progress');
        this.reviewTasks = tasks.filter(t => t.status === 'review');
        this.doneTasks = tasks.filter(t => t.status === 'done');
      })
    );
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }

  // Handle CDK Drag & Drop events
  drop(event: CdkDragDrop<Task[]>, targetColumn: 'todo' | 'in_progress' | 'review' | 'done') {
    const task = event.item.data as Task;
    
    // Check if we dropped into a different column
    if (task.status !== targetColumn && task._id) {
      // Trigger service update (backend triggers broadcast)
      this.store.updateTask(task._id, { status: targetColumn }).subscribe({
        error: (err) => {
          // If conflict/error, alert user. The socket update will reload standard state.
          alert('Failed to move task: ' + (err.error?.error || err.message));
        }
      });
    }
  }

  onCreateTask() {
    this.selectedTask = null; // Open modal in creation mode
  }

  onSelectTask(task: Task) {
    this.selectedTask = task; // Open modal in edit mode
  }

  onCloseModal() {
    this.selectedTask = undefined; // Close modal
  }

  toggleActivities() {
    this.showActivities = !this.showActivities;
  }
}
