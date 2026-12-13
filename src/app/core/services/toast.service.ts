import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: number;
  type: ToastType;
  title?: string;
  message: string;
  durationMs: number;
}

export interface ToastOptions {
  type?: ToastType;
  title?: string;
  durationMs?: number;
}

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private nextId = 1;
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly toastsSignal = signal<ToastMessage[]>([]);

  readonly toasts = this.toastsSignal.asReadonly();

  show(message: string, options: ToastOptions = {}): number {
    const id = this.nextId++;
    const durationMs = options.durationMs ?? 4000;
    const toast: ToastMessage = {
      id,
      type: options.type ?? 'info',
      title: options.title,
      message,
      durationMs,
    };

    this.toastsSignal.update((current) => [...current, toast]);

    if (durationMs > 0) {
      const timer = setTimeout(() => this.dismiss(id), durationMs);
      this.timers.set(id, timer);
    }

    return id;
  }

  success(message: string, title = 'Success', durationMs = 4000): number {
    return this.show(message, { type: 'success', title, durationMs });
  }

  error(message: string, title = 'Error', durationMs = 5500): number {
    return this.show(message, { type: 'error', title, durationMs });
  }

  warning(message: string, title = 'Warning', durationMs = 4500): number {
    return this.show(message, { type: 'warning', title, durationMs });
  }

  info(message: string, title = 'Notice', durationMs = 4000): number {
    return this.show(message, { type: 'info', title, durationMs });
  }

  dismiss(id: number): void {
    const timer = this.timers.get(id);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(id);
    }

    this.toastsSignal.update((current) => current.filter((item) => item.id !== id));
  }

  clear(): void {
    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }
    this.timers.clear();
    this.toastsSignal.set([]);
  }
}
