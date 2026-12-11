export type SystemId = 'projects' | 'skills' | 'about' | 'contact';
export type PlanetPattern =
  | 'molten'
  | 'ocean'
  | 'terrestrial'
  | 'banded'
  | 'crystalline'
  | 'mesh'
  | 'harmonic';
export type HobbyVisualType = 'guitar' | 'singing' | 'stargazing' | 'fitness' | 'model-un';

export interface OwnerProfile {
  name: string;
  brand: string;
  degree: string;
  university: string;
  graduationYear: string;
  status: string;
  location: string;
  headline: string;
  bio: string;
  goals: string[];
  email: string;
  github: string;
  githubHandle: string;
  linkedin: string;
  linkedinHandle: string;
}

export interface SystemConfig {
  id: SystemId;
  code: string;
  name: string;
  subtitle: string;
  center: [number, number, number];
  overviewCamera: [number, number, number];
  overviewTarget: [number, number, number];
  accent: string;
  mapPos: { x: number; y: number };
}

export interface ProjectPlanetData {
  id: string;
  name: string;
  tagline: string;
  description: string;
  role: string;
  tech: string[];
  github: string;
  demo: string;
  orbitRadius: number;
  orbitSpeed: number;
  size: number;
  inclination: number;
  initialAngle: number;
  pattern: PlanetPattern;
  colors: [string, string, string];
  atmosphereColor: string;
  hasRings: boolean;
  ringColor?: string;
}

export interface SkillStarData {
  id: string;
  name: string;
  category: string;
  level: string;
  description: string;
  pos: [number, number, number];
  color: string;
  connections: string[];
  projects: string[];
}

export interface AboutPlanetData {
  id: string;
  name: string;
  tagline: string;
  description: string;
  role: string;
  tech: string[];
  goals: string[];
  size: number;
}

export interface HobbyMoonData {
  id: string;
  name: string;
  visualType: HobbyVisualType;
  tagline: string;
  description: string;
  orbitRadius: number;
  orbitSpeed: number;
  size: number;
  inclination: number;
  initialAngle: number;
  color: string;
  accent: string;
  highlights: string[];
}

export interface ContactChannel {
  id: string;
  label: string;
  value: string;
  href: string;
  copyable: boolean;
}

export interface ContactBeaconData {
  id: string;
  name: string;
  tagline: string;
  description: string;
  channels: ContactChannel[];
}

export declare const OWNER: OwnerProfile;
export declare const SYSTEMS: Record<SystemId, SystemConfig>;
export declare const PROJECTS: ProjectPlanetData[];
export declare const SKILLS: SkillStarData[];
export declare const ABOUT_PLANET: AboutPlanetData;
export declare const HOBBIES: HobbyMoonData[];
export declare const CONTACT_BEACON: ContactBeaconData;
