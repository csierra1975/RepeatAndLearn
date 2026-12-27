import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Session, localDay } from './api';
import { StudyClock, TICK_SECONDS, studyingAt } from './study-kind';
import { onStudySign } from './study-signs';
import type { StudyData } from './study-period';

const SEND_EVERY = 60_000;

@Injectable({ providedIn: 'root' })
export class StudyTime {
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly clock = new StudyClock();
  private user: string | undefined;
  private started = false;
  private sent = Date.now();

  /** Starts counting. Called once, by the application. */
  start() {
    if (this.started) return;
    this.started = true;
    const sign = () => this.clock.sign(Date.now());
    for (const event of ['pointerdown', 'keydown', 'input', 'scroll']) addEventListener(event, sign, { capture: true, passive: true });
    onStudySign(sign);
    setInterval(() => this.tick(), TICK_SECONDS * 1000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void this.send();
    });
  }

  private tick() {
    const me = this.session.profile();
    // What one person studied is never sent as another's.
    if (me?.id !== this.user) {
      this.clock.take();
      this.user = me?.id;
    }
    if (!me) return;
    this.clock.tick(Date.now(), studyingAt(this.router.url, me.correction), document.visibilityState === 'visible', localDay());
    if (Date.now() - this.sent >= SEND_EVERY) void this.send();
  }

  /** Sends what has been counted. What cannot be sent now is kept for later. */
  async send() {
    this.sent = Date.now();
    if (!this.session.profile() || this.session.profile()!.id !== this.user) return;
    const counted = this.clock.take();
    for (const day of new Set(counted.map((one) => one.day))) {
      const mine = counted.filter((one) => one.day === day);
      const entries = mine.map(({ kind, item, seconds }) => ({ kind, item, seconds: Math.min(seconds, 3600) }));
      try {
        const response = await fetch('/api/study-time', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ day, entries }),
          // So it arrives even if the application is being closed.
          keepalive: true,
        });
        if (response.status >= 500) throw new Error(`answered ${response.status}`);
      } catch {
        for (const one of mine) this.clock.add(one);
      }
    }
  }

  async read(from: string, to: string, lang?: string) {
    await this.send();
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return firstValueFrom(this.http.get<StudyData>('/api/study-time', { params: { from, to, zone, ...(lang && { lang }) } }));
  }
}

