import type { CityPlotModel } from '../types.ts';
import { createFishRig, type FishRig } from './fishModel.ts';
import { WaterEffectsSystem } from './waterEffects.ts';

export interface FishProgressState {
  readonly eatenCount: number;
  readonly totalEmptyDays: number;
  readonly currentDate: string | null;
  readonly completed: boolean;
  readonly fishConsumedMarkers: ReadonlySet<string>;
}

/**
 * Deterministic Hungry Fish controller.
 * Tracks `fishConsumedMarkers` separately from immutable source ContributionCalendarData.
 */
export class HungryFishController {
  public readonly rig: FishRig;
  public readonly effects: WaterEffectsSystem;
  public readonly fishConsumedMarkers = new Set<string>();

  private readonly route: readonly CityPlotModel[];
  private targetIndex = 0;
  private chompTimer = 0;
  private bubbleCooldown = 0;
  private completed = false;
  private onProgress?: (state: FishProgressState) => void;

  constructor(
    fishRoute: readonly CityPlotModel[],
    onProgress?: (state: FishProgressState) => void
  ) {
    this.rig = createFishRig();
    this.effects = new WaterEffectsSystem();
    this.onProgress = onProgress;
    // Defensive filter: fish ONLY ever visits empty (zero-contribution) plots
    this.route = fishRoute.filter((p) => p.isEmpty && p.day.count === 0);
    this.reset();
  }

  public reset(): void {
    this.targetIndex = 0;
    this.chompTimer = 0;
    this.fishConsumedMarkers.clear();
    this.completed = this.route.length === 0;
    this.effects.clear();

    if (this.route.length > 0) {
      const first = this.route[0];
      this.rig.root.position.set(first.worldX - 2.5, 0.38, first.worldZ);
      this.rig.root.visible = true;
    } else {
      this.rig.root.position.set(0, 0.38, 6.2);
    }

    this.emitProgress();
  }

  public getConsumedMarkers(): ReadonlySet<string> {
    return this.fishConsumedMarkers;
  }

  private emitProgress(): void {
    const current = this.route[this.targetIndex];
    this.onProgress?.({
      eatenCount: this.fishConsumedMarkers.size,
      totalEmptyDays: this.route.length,
      currentDate: current ? current.day.date : null,
      completed: this.completed,
      fishConsumedMarkers: this.fishConsumedMarkers,
    });
  }

  public update(dt: number, elapsedSec: number): void {
    this.effects.update(dt);

    if (this.route.length === 0) {
      const angle = elapsedSec * 0.5;
      this.rig.root.position.set(Math.cos(angle) * 8, 0.35, Math.sin(angle) * 6);
      this.rig.root.rotation.y = -angle;
      this.rig.animate(elapsedSec, 0.5, 0);
      return;
    }

    if (this.completed) {
      const angle = elapsedSec * 0.45;
      const nx = Math.cos(angle) * 24;
      const nz = Math.sin(angle) * 6.2;
      const dx = nx - this.rig.root.position.x;
      const dz = nz - this.rig.root.position.z;
      this.rig.root.position.set(nx, 0.42 + Math.sin(elapsedSec * 2) * 0.08, nz);
      this.rig.root.rotation.y = Math.atan2(dx, dz);
      this.rig.animate(elapsedSec, 0.7, 0);
      return;
    }

    const target = this.route[this.targetIndex];
    const tx = target.worldX;
    const ty = 0.38;
    const tz = target.worldZ;

    const pos = this.rig.root.position;
    const dx = tx - pos.x;
    const dz = tz - pos.z;
    const dist = Math.hypot(dx, dz);

    const speed = 5.4;
    if (dist > 0.24) {
      const step = Math.min(dist, speed * dt);
      pos.x += (dx / dist) * step;
      pos.z += (dz / dist) * step;
      pos.y = ty + Math.sin(elapsedSec * 4.5) * 0.06;

      const desiredYaw = Math.atan2(dx, dz);
      let diff = desiredYaw - this.rig.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.rig.root.rotation.y += diff * Math.min(1, dt * 10);

      this.bubbleCooldown -= dt;
      if (this.bubbleCooldown <= 0) {
        this.effects.spawnBubble(pos.x, pos.y, pos.z);
        this.bubbleCooldown = 0.14;
      }
    } else {
      if (!this.fishConsumedMarkers.has(target.day.date) && target.day.count === 0) {
        this.fishConsumedMarkers.add(target.day.date);
        this.chompTimer = 0.28;
        this.effects.spawnEatBurst(tx, 0.32, tz);
      }

      this.targetIndex++;
      if (this.targetIndex >= this.route.length) {
        this.completed = true;
      }
      this.emitProgress();
    }

    if (this.chompTimer > 0) {
      this.chompTimer = Math.max(0, this.chompTimer - dt);
    }
    const chompAmount = this.chompTimer > 0 ? Math.sin((this.chompTimer / 0.28) * Math.PI) : 0;
    this.rig.animate(elapsedSec, 1.0, chompAmount);
  }
}
