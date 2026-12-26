export type ClockState = 'countdown' | 'running' | 'paused' | 'done';

/** Trainingsuhr: Pausen und Countdowns zählen nicht zur Trainingszeit. */
export class SessionClock {
  state: ClockState = 'countdown';
  elapsed = 0;
  countdownLeft: number;

  constructor(
    readonly duration: number,
    private readonly countdown: number,
  ) {
    this.countdownLeft = countdown;
  }

  get remaining(): number {
    return this.duration - this.elapsed;
  }

  update(dt: number): void {
    if (this.state === 'countdown') {
      this.countdownLeft = Math.max(0, this.countdownLeft - dt);
      if (this.countdownLeft < 1e-9) this.state = 'running';
    } else if (this.state === 'running') {
      this.elapsed = Math.min(this.duration, this.elapsed + dt);
      if (this.duration - this.elapsed < 1e-9) {
        this.elapsed = this.duration;
        this.state = 'done';
      }
    }
  }

  pause(): void {
    if (this.state !== 'done') this.state = 'paused';
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.countdownLeft = this.countdown;
    this.state = 'countdown';
  }
}
