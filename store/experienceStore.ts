'use client';
import { create } from 'zustand';

export type Quality = 'high' | 'medium' | 'low';
export type Mode = 'scroll' | 'process' | 'formation' | 'inspect' | 'machine';
export type MaterialKey = 'aluminium' | 'copper' | 'steel';
export type DisplayMode = 'material' | 'wireframe' | 'section' | 'raw';
export type MachinePart = 'deposition' | 'robot' | 'platform' | 'material' | 'control' | 'enclosure' | null;
export type Phase = 'journey' | 'library' | 'final' | 'hidden';

interface XP {
  webgl: boolean | null;
  quality: Quality;
  ready: boolean;          // hero asset loaded + compiled
  allReady: boolean;       // every chapter's assets loaded
  progress: number;        // genuine loading progress 0..100
  loadError: string | null;
  mode: Mode;
  chapter: number;         // 0..6 (journey), drives the chapter nav
  phase: Phase;
  material: MaterialKey;
  libraryMaterial: MaterialKey;
  annotation: string | null;
  // formation timeline
  buildPlaying: boolean;
  buildOverride: number | null;   // null = follow scroll
  // precision
  display: DisplayMode;
  compareTouched: boolean;
  // machine
  exploded: boolean;
  part: MachinePart;
  // global
  sound: boolean;
  paused: boolean;
  reduced: boolean;
  set: (p: Partial<XP>) => void;
}

export const useXP = create<XP>((set) => ({
  webgl: null, quality: 'medium', ready: false, allReady: false, progress: 0, loadError: null,
  mode: 'scroll', chapter: 0, phase: 'journey', material: 'steel', libraryMaterial: 'aluminium', annotation: null,
  buildPlaying: false, buildOverride: null, display: 'material', compareTouched: false,
  exploded: false, part: null, sound: false, paused: false, reduced: false,
  set: (p) => set(p),
}));
export const xp = () => useXP.getState();
