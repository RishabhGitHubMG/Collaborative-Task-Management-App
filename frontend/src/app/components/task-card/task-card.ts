import { Component, Input, Output, EventEmitter, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Subscription } from 'rxjs';
import { Task, User } from '../../services/task.service';
import { TaskStore } from '../../state/task.store';

@Component({
  selector: 'app-task-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './task-card.html',
  styleUrls: ['./task-card.css']
})
export class TaskCardComponent implements OnInit, OnDestroy {
  @Input() task!: Task;
  @Output() taskClick = new EventEmitter<Task>();

  editors: User[] = [];
  private sub = new Subscription();

  constructor(private store: TaskStore) {}

  ngOnInit() {
    // Listen to store for active editors on this task
    this.sub.add(
      this.store.activeEdits$.subscribe(edits => {
        if (this.task._id) {
          const currentEditingUser = this.store.getCurrentUser();
          // Filter out the current user so they don't see themselves as editing
          this.editors = (edits[this.task._id] || []).filter(
            u => u.name !== currentEditingUser?.name
          );
        }
      })
    );
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }

  get completedSubtasksCount(): number {
    if (!this.task.subtasks) return 0;
    return this.task.subtasks.filter(s => s.completed).length;
  }

  isOverdue(dueDateStr: string): boolean {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const dueDate = new Date(dueDateStr);
    dueDate.setHours(0, 0, 0, 0);
    return dueDate < today && this.task.status !== 'done';
  }

  onClick() {
    this.taskClick.emit(this.task);
  }
}
