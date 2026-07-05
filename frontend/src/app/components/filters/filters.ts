import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subscription } from 'rxjs';
import { TaskStore, TaskFilters } from '../../state/task.store';

@Component({
  selector: 'app-filters',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './filters.html',
  styleUrls: ['./filters.css']
})
export class FiltersComponent implements OnInit, OnDestroy {
  filters!: TaskFilters;
  availableTags: string[] = [];
  
  private sub = new Subscription();

  constructor(private store: TaskStore) {}

  ngOnInit() {
    this.sub.add(
      this.store.filters$.subscribe(f => this.filters = f)
    );
    this.sub.add(
      this.store.uniqueTags$.subscribe(tags => this.availableTags = tags)
    );
  }

  ngOnDestroy() {
    this.sub.unsubscribe();
  }

  onSearchChange(search: string) {
    this.store.updateFilters({ search });
  }

  togglePriority(priority: 'low' | 'medium' | 'high') {
    const priorities = [...this.filters.priorities];
    const index = priorities.indexOf(priority);
    if (index > -1) {
      priorities.splice(index, 1);
    } else {
      priorities.push(priority);
    }
    this.store.updateFilters({ priorities });
  }

  toggleTag(tag: string) {
    const tags = [...this.filters.tags];
    const index = tags.indexOf(tag);
    if (index > -1) {
      tags.splice(index, 1);
    } else {
      tags.push(tag);
    }
    this.store.updateFilters({ tags });
  }

  onSortChange(sortBy: 'createdAt' | 'dueDate' | 'priority') {
    this.store.updateFilters({ sortBy });
  }
}
