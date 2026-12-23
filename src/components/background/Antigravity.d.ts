import type { CSSProperties, ReactElement } from 'react';

export interface AntigravityProps {
  colors?: string[];
  color?: string;
  colorMode?: 'conic' | 'radial' | 'random' | 'flow';
  count?: number;
  edgeCount?: number;
  magnetRadius?: number;
  ringRadius?: number;
  particleSize?: number;
  autoAnimate?: boolean;
  clickRipple?: boolean;
  colorSpeed?: number;
  particleShape?: 'capsule' | 'sphere' | 'box' | 'tetrahedron';
  particleVariance?: number;
  fieldMode?: 'repel' | 'attract';
  fieldStrength?: number;
  waveAmplitude?: number;
  waveCount?: number;
  waveSpeed?: number;
  rotationSpeed?: number;
  pulseSpeed?: number;
  depthFactor?: number;
  ambient?: number;
  lerpSpeed?: number;
  clickBurst?: boolean;
  interactive?: boolean;
  intro?: boolean;
  lightMode?: boolean;
  opacity?: number;
  maxDevicePixelRatio?: number;
  className?: string;
  style?: CSSProperties;
}

export default function Antigravity(props: AntigravityProps): ReactElement;
