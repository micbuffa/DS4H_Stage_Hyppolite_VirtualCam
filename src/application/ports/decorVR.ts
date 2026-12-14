export type VRPhase = 'checking' | 'ready' | 'unsupported' | 'entering' | 'active' | 'exiting' | 'error' | 'disposed';
export interface VRStatus { phase: VRPhase; message: string }
export interface VRAvailability { available: boolean; message?: string }
export interface VRSessionPort {
  prepare(): Promise<VRAvailability>;
  enter(): Promise<void>;
  exit(): Promise<void>;
  onEnded(listener: () => void): () => void;
  dispose(): void;
}
export interface DecorVR {
  readonly status: VRStatus;
  readonly ready: Promise<void>;
  subscribe(listener: (state: VRStatus) => void): () => void;
  enter(): Promise<void>;
  exit(): Promise<void>;
  dispose(): void;
}
