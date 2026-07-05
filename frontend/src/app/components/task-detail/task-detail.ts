import { Component, Input, Output, EventEmitter, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { Task, User, Subtask } from '../../services/task.service';
import { TaskStore } from '../../state/task.store';

@Component({
  selector: 'app-task-detail',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './task-detail.html',
  styleUrls: ['./task-detail.css']
})
export class TaskDetailModalComponent implements OnInit, OnDestroy {
  @Input() task: Task | null = null; // null means we are creating a new task
  @Output() close = new EventEmitter<void>();

  localTask!: Task;
  isNew = false;
  
  onlineUsers: User[] = [];
  otherEditors: User[] = [];
  selectedAssigneeIndex = -1;

  // New item inputs
  newTag = '';
  newSubtaskTitle = '';

  // Conflict Resolution state
  conflictState: { error: string, currentTask: Task } | null = null;

  private sub = new Subscription();

  constructor(private store: TaskStore) {}

  ngOnInit() {
    this.isNew = !this.task;

    if (this.isNew) {
      // Initialize defaults for a new task
      this.localTask = {
        title: '',
        description: '',
        status: 'todo',
        priority: 'medium',
        assignee: null,
        tags: [],
        subtasks: [],
        dueDate: null
      };
    } else {
      // Deep clone task data to prevent editing the reactive store task directly
      this.localTask = JSON.parse(JSON.stringify(this.task));
      
      // Start edit socket status indicator
      if (this.localTask._id) {
        this.store.startEditing(this.localTask._id);
      }
    }

    // Subscribe to online users list
    this.sub.add(
      this.store.onlineUsers$.subscribe(users => {
        this.onlineUsers = users;
        this.updateSelectedAssigneeIndex();
      })
    );

    // Subscribe to other editors list on this task
    if (!this.isNew && this.task?._id) {
      this.sub.add(
        this.store.activeEdits$.subscribe(edits => {
          const currentEditingUser = this.store.getCurrentUser();
          this.otherEditors = (edits[this.task!._id!] || []).filter(
            u => u.name !== currentEditingUser?.name
          );
        })
      );
    }
  }

  ngOnDestroy() {
    // Release edit status indicator
    if (!this.isNew && this.localTask?._id) {
      this.store.stopEditing(this.localTask._id);
    }
    this.sub.unsubscribe();
  }

  updateSelectedAssigneeIndex() {
    if (!this.localTask.assignee) {
      this.selectedAssigneeIndex = -1;
      return;
    }
    this.selectedAssigneeIndex = this.onlineUsers.findIndex(
      u => u.name === this.localTask.assignee?.name
    );
  }

  onAssigneeChange(index: number) {
    this.selectedAssigneeIndex = index;
    if (index === -1) {
      this.localTask.assignee = null;
    } else {
      this.localTask.assignee = this.onlineUsers[index];
    }
  }

  addTag() {
    const val = this.newTag.trim();
    if (val && !this.localTask.tags.some(t => t.toLowerCase() === val.toLowerCase())) {
      this.localTask.tags.push(val);
    }
    this.newTag = '';
  }

  removeTag(idx: number) {
    this.localTask.tags.splice(idx, 1);
  }

  addSubtask() {
    const val = this.newSubtaskTitle.trim();
    if (val) {
      this.localTask.subtasks.push({ title: val, completed: false });
    }
    this.newSubtaskTitle = '';
  }

  removeSubtask(idx: number) {
    this.localTask.subtasks.splice(idx, 1);
  }

  onSave() {
    if (!this.localTask.title.trim()) return;

    // Trigger save (create or update)
    if (this.isNew) {
      this.store.createTask(this.localTask).subscribe({
        next: () => this.onClose(),
        error: (err) => alert('Failed to create task: ' + err.message)
      });
    } else {
      this.store.updateTask(this.localTask._id!, this.localTask).subscribe({
        next: () => this.onClose(),
        error: (err) => {
          if (err.status === 409) {
            // Version conflict! Show conflict screen
            this.conflictState = {
              error: err.error?.error || 'Conflict occurred.',
              currentTask: err.error?.currentTask
            };
          } else {
            alert('Failed to update task: ' + err.message);
          }
        }
      });
    }
  }

  onDelete() {
    if (this.localTask._id && confirm('Are you sure you want to delete this task?')) {
      this.store.deleteTask(this.localTask._id).subscribe({
        next: () => this.onClose(),
        error: (err) => alert('Failed to delete task: ' + err.message)
      });
    }
  }

  onClose() {
    this.close.emit();
  }

  // Conflict Resolution:
  resolveDiscard() {
    // Replaces everything with server state and closes modal
    this.onClose();
  }

  resolveOverwrite() {
    // Saves again, but passing forceOverwrite: true to skip OCC checks on the server
    if (!this.localTask._id) return;
    this.store.updateTask(this.localTask._id, this.localTask, true).subscribe({
      next: () => this.onClose(),
      error: (err) => alert('Failed to overwrite task: ' + err.message)
    });
  }

  resolveMerge() {
    if (!this.conflictState || !this.localTask._id) return;
    const dbTask = this.conflictState.currentTask;

    // Smart Merge Strategy:
    // 1. Text description: append descriptions with a note if they differ
    let mergedDesc = this.localTask.description;
    if (dbTask.description && dbTask.description !== this.localTask.description) {
      mergedDesc = `${this.localTask.description}\n\n[Collaborator's Edits]: ${dbTask.description}`;
    }

    // 2. Tags: Union of both sets
    const mergedTags = Array.from(new Set([...this.localTask.tags, ...(dbTask.tags || [])]));

    // 3. Subtasks: Union by subtask title
    const subtaskMap = new Map<string, boolean>();
    dbTask.subtasks.forEach(s => subtaskMap.set(s.title, s.completed));
    // Local edits overwrite server states on duplicate title
    this.localTask.subtasks.forEach(s => subtaskMap.set(s.title, s.completed));
    const mergedSubtasks: Subtask[] = Array.from(subtaskMap.entries()).map(([title, completed]) => ({
      title,
      completed
    }));

    // Update local task properties
    this.localTask.description = mergedDesc;
    this.localTask.tags = mergedTags;
    this.localTask.subtasks = mergedSubtasks;
    
    // Set the version matching the database task so that subsequent standard saves will pass
    this.localTask.__v = dbTask.__v;

    // Reset conflict status to show the edit form with merged fields for confirmation
    this.conflictState = null;
  }
}
