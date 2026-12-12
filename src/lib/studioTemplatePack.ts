import type { StudioTemplateDefinition } from './layoutTypes';
import { BENTO_AND_TERMINAL_TEMPLATES } from './templates/bentoAndTerminalPack';
import { CYBER_AND_PIXEL_TEMPLATES } from './templates/cyberAndPixelPack';
import { EDITORIAL_AND_DATA_TEMPLATES } from './templates/editorialAndDataPack';
import { LUXURY_ROLE_ARTIFACT_TEMPLATES } from './templates/luxuryRoleArtifactPack';

export const EXTRA_STUDIO_TEMPLATES: StudioTemplateDefinition[] = [
  ...BENTO_AND_TERMINAL_TEMPLATES,
  ...CYBER_AND_PIXEL_TEMPLATES,
  ...EDITORIAL_AND_DATA_TEMPLATES,
  ...LUXURY_ROLE_ARTIFACT_TEMPLATES,
];
