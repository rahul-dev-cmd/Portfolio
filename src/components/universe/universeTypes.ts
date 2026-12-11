import type {
  AboutPlanetData,
  ContactBeaconData,
  HobbyMoonData,
  ProjectPlanetData,
  SkillStarData,
  SystemId,
} from '../../data/data';
import type { Vec3 } from '../../utils/galaxyMath';

export type SelectedBody =
  | { kind: 'project'; data: ProjectPlanetData }
  | { kind: 'skill'; data: SkillStarData }
  | { kind: 'about'; data: AboutPlanetData }
  | { kind: 'hobby'; data: HobbyMoonData }
  | { kind: 'contact'; data: ContactBeaconData };

export interface HoveredBodyInfo {
  id: string;
  kind: SelectedBody['kind'];
  name: string;
  subtitle: string;
  accent: string;
}

export interface CameraFlightCommand {
  id: number;
  toPos: Vec3;
  toTarget: Vec3;
  duration?: number;
  isInterSystem?: boolean;
  focusSystem?: SystemId;
}
