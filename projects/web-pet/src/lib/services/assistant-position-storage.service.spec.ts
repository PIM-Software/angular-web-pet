import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';

import { ASSISTANT_STORAGE_KEY } from '../models/assistant-config.model';
import { AssistantPositionStorageService } from './assistant-position-storage.service';

describe('AssistantPositionStorageService', () => {
  let storage: AssistantPositionStorageService;

  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal('innerWidth', 1280);
    vi.stubGlobal('innerHeight', 720);
    TestBed.configureTestingModule({});
    storage = TestBed.inject(AssistantPositionStorageService);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('starts collapsed and visible near the bottom-right when no state exists', () => {
    expect(storage.readState()).toEqual({ x: 1144, y: 584, collapsed: true, hidden: false });
  });

  it('restores a valid saved position and visibility preferences', () => {
    const saved = { x: 200, y: 300, collapsed: false, hidden: true };
    localStorage.setItem(ASSISTANT_STORAGE_KEY, JSON.stringify(saved));
    expect(storage.readState()).toEqual(saved);
  });

  it.each(['{broken', 'null', '[]', '{"x":"200","y":300}', '{"x":200,"y":1e999}'])(
    'recovers defaults from invalid storage: %s',
    (raw) => {
      localStorage.setItem(ASSISTANT_STORAGE_KEY, raw);
      expect(storage.readState()).toEqual({ x: 1144, y: 584, collapsed: true, hidden: false });
    }
  );

  it('resets an offscreen position while preserving valid preferences', () => {
    localStorage.setItem(
      ASSISTANT_STORAGE_KEY,
      JSON.stringify({ x: 9999, y: -1, collapsed: false, hidden: true })
    );
    expect(storage.readState()).toEqual({ x: 1144, y: 584, collapsed: false, hidden: true });
  });

  it('ignores invalid preference types without discarding a valid position', () => {
    localStorage.setItem(
      ASSISTANT_STORAGE_KEY,
      JSON.stringify({ x: 50, y: 60, collapsed: 'false', hidden: 1 })
    );
    expect(storage.readState()).toEqual({ x: 50, y: 60, collapsed: true, hidden: false });
  });

  it('serializes rounded coordinates and visibility at the namespaced key', () => {
    storage.writeState({ x: 40.6, y: 50.2, collapsed: false, hidden: true });
    expect(JSON.parse(localStorage.getItem(ASSISTANT_STORAGE_KEY)!)).toEqual({
      x: 41,
      y: 50,
      collapsed: false,
      hidden: true
    });
  });

  it('keeps defaults usable when reads are denied', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(storage.readState()).toEqual({ x: 1144, y: 584, collapsed: true, hidden: false });
  });

  it('does not throw when persistence writes fail', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(() => storage.writeState(storage.defaultState())).not.toThrow();
  });

  it('clamps a dropped mascot to the viewport margins', () => {
    expect(storage.normalizeDroppedPosition({ x: -20, y: 9999 })).toEqual({ x: 24, y: 584 });
  });

  it('does not generate negative default coordinates in a tiny viewport', () => {
    vi.stubGlobal('innerWidth', 80);
    vi.stubGlobal('innerHeight', 80);
    expect(storage.defaultPosition()).toEqual({ x: 0, y: 0 });
  });

  it('uses actual viewport dimensions when access to storage itself is blocked', () => {
    vi.stubGlobal('innerWidth', 375);
    vi.stubGlobal('innerHeight', 667);
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(storage.defaultPosition()).toEqual({ x: 239, y: 531 });
  });

  it('keeps tiny-viewport dropped positions in range without an impossible margin', () => {
    vi.stubGlobal('innerWidth', 80);
    vi.stubGlobal('innerHeight', 80);
    expect(storage.normalizeDroppedPosition({ x: 1000, y: -20 })).toEqual({ x: 0, y: 0 });
    expect(storage.isPositionInsideViewport(storage.defaultPosition())).toBe(true);
  });
});
