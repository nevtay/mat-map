export type CategoryId =
  | 'position'
  | 'guard'
  | 'pass'
  | 'sweep'
  | 'sub'
  | 'escape'
  | 'takedown'
  | 'transition';

export interface Category {
  id: CategoryId;
  name: string;
  /** CSS colour, usually a `var(--c-*)` token from index.css */
  color: string;
}

export type MediaType = 'image' | 'video' | 'pdf' | 'link';

export interface MediaItem {
  id: string;
  kind: 'upload' | 'url';
  type: MediaType;
  name: string;
  /** Remote link (kind: 'url') or hosted file URL from a storage adapter */
  url?: string;
  /** Inline file data for adapters that keep uploads locally */
  dataUrl?: string;
}

export interface Step {
  id: string;
  /** Centre of the step card, in map (world) coordinates */
  x: number;
  y: number;
  title: string;
  category: CategoryId;
  notes: string;
  media: MediaItem[];
}

export interface Connection {
  id: string;
  from: string;
  /** One or more steps this branch leads to */
  to: string[];
  /** What the partner does that sends you down this branch */
  label: string;
  /** Custom trigger-label position per destination step id, in world coordinates. Unset destinations use the curve's midpoint. */
  waypoints?: Record<string, Point>;
}

export interface Viewport {
  x: number;
  y: number;
  k: number;
}

export interface MindMap {
  id: string;
  /** Schema version, bumped when the shape changes (see lib/mapFactory.migrate) */
  v: number;
  name: string;
  createdAt: number;
  updatedAt: number;
  nodes: Step[];
  edges: Connection[];
  vp: Viewport | null;
}

export type Selection = { type: 'node'; id: string } | { type: 'edge'; id: string } | null;

export interface Size {
  w: number;
  h: number;
}

export interface Point {
  x: number;
  y: number;
}
