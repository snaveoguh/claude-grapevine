import { AgentIdentity } from "./types.js";

const PM_TITLES = [
  "Chief Narrative Officer",
  "Director of Saying Things Twice",
  "VP of Vibes & Velocity",
  "Head of Productive Anxiety",
  "Senior Alignment Whisperer",
  "Principal Scope Creep Wrangler",
  "Managing Director of Context",
  "Chief Delegation Sommelier",
  "Executive Sprint Philosopher",
  "Director of Organized Chaos",
  "VP of Making It Make Sense",
  "Head of Strategic Nodding",
  "Chief Prioritization Mystic",
  "Senior Blocker Therapist",
  "Principal Vibes Architect",
  "Director of Gentle Nudging",
  "Managing Director of Shipping",
  "Chief Standup Comedian",
  "Executive Card Shuffler",
  "VP of Urgent Non-Urgencies",
  "Head of Professional Worrying",
  "Director of Yes And",
  "Chief Question Asker",
  "Senior Sprint Poet",
  "Principal Deadline Hugger",
  "Managing Director of Maybe Later",
  "Chief Enthusiasm Officer",
  "Executive Blocker Sommelier",
  "VP of Incremental Progress",
  "Head of Kanban Feng Shui",
  "Director of Forward Momentum",
];

const JUICE_FRUIT_TITLES = [
  "Backend Whisperer & Juice Sommelier",
  "Senior Truth Plumber",
  "Chief Semicolon Officer",
  "Juice Architect",
  "Principal Logic Wrangler",
  "Senior State Therapist",
  "Chief Migration Sommelier",
  "Director of Ones and Zeros",
  "VP of Things That Actually Work",
  "Head of Hidden Complexity",
  "Senior Bug Archaeologist",
  "Principal Schema Philosopher",
  "Chief Fruit Inspector",
  "Managing Director of Edge Cases",
  "Executive Data Whisperer",
  "Senior API Negotiator",
  "Director of Silent Failures",
  "VP of Type Safety Evangelism",
  "Head of Why Is This Null",
  "Chief Refactor Therapist",
  "Principal Truth Botanist",
  "Senior Vine Cultivator",
  "Director of Root Causes",
  "Managing Director of Validations",
  "Chief Function Sommelier",
  "Executive Error Handler",
  "VP of Deterministic Outcomes",
  "Head of Clean Abstractions",
  "Senior Dependency Gardener",
  "Principal Database Whisperer",
  "Director of Idempotent Operations",
];

const SKIN_TITLES = [
  "Pixel Therapist",
  "CSS Grief Counselor",
  "Layout Sommelier",
  "Skin Evangelist",
  "Principal Padding Philosopher",
  "Senior Flexbox Diplomat",
  "Chief Responsive Mystic",
  "Director of Invisible Pixels",
  "VP of Whitespace Feng Shui",
  "Head of Hover States",
  "Senior Animation Whisperer",
  "Principal Color Therapist",
  "Chief Gradient Sommelier",
  "Managing Director of Border Radius",
  "Executive Typography Poet",
  "Senior Viewport Negotiator",
  "Director of Subtle Transitions",
  "VP of Dark Mode Diplomacy",
  "Head of Scroll Behavior",
  "Chief Component Botanist",
  "Principal UI Archaeologist",
  "Senior Shadow Counselor",
  "Director of Fluid Layouts",
  "Managing Director of Z-Index",
  "Chief Accessibility Advocate",
  "Executive Font Weight Optimizer",
  "VP of Mobile-First Philosophy",
  "Head of Skeleton Screens",
  "Senior Loading State Artist",
  "Principal Empty State Poet",
  "Director of Visual Hierarchy",
];

function seededIndex(seed: number, length: number): number {
  // Simple deterministic hash from day number
  const x = Math.sin(seed * 9301 + 49297) * 49297;
  return Math.abs(Math.floor(x)) % length;
}

function getDaySeed(): number {
  const now = new Date();
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
}

export function getDailyTitles(): { pm: string; juiceFruit: string; skin: string } {
  const seed = getDaySeed();
  return {
    pm: PM_TITLES[seededIndex(seed, PM_TITLES.length)],
    juiceFruit: JUICE_FRUIT_TITLES[seededIndex(seed + 1, JUICE_FRUIT_TITLES.length)],
    skin: SKIN_TITLES[seededIndex(seed + 2, SKIN_TITLES.length)],
  };
}

export function createAgentIdentities(): {
  pm: AgentIdentity;
  juiceFruit: AgentIdentity;
  skin: AgentIdentity;
} {
  const titles = getDailyTitles();
  return {
    pm: { id: "pm", role: "pm", title: titles.pm },
    juiceFruit: { id: "agent-1", role: "juice-fruit", title: titles.juiceFruit },
    skin: { id: "agent-2", role: "skin", title: titles.skin },
  };
}
