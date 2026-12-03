import {
  Accessibility, BookOpenCheck, Bot, Briefcase, Bug, CirclePlay, ClipboardCheck, CloudCog, CodeXml, Compass, CopyCheck, Cpu, Crown,
  Database, DraftingCompass, EyeOff, FileSearch, FileText, Flag, FlaskConical, Gauge, GitBranch, GitCompare, GitFork, GraduationCap,
  History, Inbox, Landmark, Languages, LayoutTemplate, LifeBuoy, ListChecks, Mail, MessageCircle, Network, NotebookPen, PackageCheck,
  Palette, Puzzle, Radar, Scale, ScanEye, ScanSearch, ScanText, ScrollText, Send, ServerCog, Settings2, ShieldAlert, ShieldCheck, Siren,
  Smartphone, Sparkles, SquareTerminal, Table2, Target, Ticket, Trello, UserRound, UsersRound, Wallet, Waypoints, Workflow, FolderSearch, Upload, FileCheck2, MessagesSquare, Route,
  Activity, CircleX, Fuel, HeartPulse, Hourglass, Moon, Rocket, Sun,
  type LucideIcon, type LucideProps,
} from 'lucide-react';

/** Icons referenced by name in the demo data (agents, subagents, departments, roles, channels). */
const MAP: Record<string, LucideIcon> = {
  accessibility: Accessibility,
  'book-open-check': BookOpenCheck,
  bot: Bot,
  briefcase: Briefcase,
  bug: Bug,
  'play-circle': CirclePlay,
  'clipboard-check': ClipboardCheck,
  'cloud-cog': CloudCog,
  'code-xml': CodeXml,
  compass: Compass,
  'copy-check': CopyCheck,
  cpu: Cpu,
  crown: Crown,
  database: Database,
  'drafting-compass': DraftingCompass,
  'eye-off': EyeOff,
  'file-search': FileSearch,
  'file-text': FileText,
  flag: Flag,
  'flask-conical': FlaskConical,
  gauge: Gauge,
  'git-branch': GitBranch,
  'git-compare': GitCompare,
  'git-fork': GitFork,
  'graduation-cap': GraduationCap,
  history: History,
  inbox: Inbox,
  landmark: Landmark,
  languages: Languages,
  'layout-template': LayoutTemplate,
  'life-buoy': LifeBuoy,
  'list-checks': ListChecks,
  mail: Mail,
  'message-circle': MessageCircle,
  network: Network,
  'notebook-pen': NotebookPen,
  'package-check': PackageCheck,
  palette: Palette,
  puzzle: Puzzle,
  radar: Radar,
  scale: Scale,
  'scan-eye': ScanEye,
  'scan-search': ScanSearch,
  'scan-text': ScanText,
  'scroll-text': ScrollText,
  send: Send,
  'server-cog': ServerCog,
  'settings-2': Settings2,
  'shield-alert': ShieldAlert,
  'shield-check': ShieldCheck,
  siren: Siren,
  smartphone: Smartphone,
  sparkles: Sparkles,
  'terminal-square': SquareTerminal,
  'table-2': Table2,
  target: Target,
  ticket: Ticket,
  trello: Trello,
  'user-round': UserRound,
  'users-round': UsersRound,
  wallet: Wallet,
  waypoints: Waypoints,
  workflow: Workflow,
  'folder-search': FolderSearch,
  upload: Upload,
  'file-check-2': FileCheck2,
  'messages-square': MessagesSquare,
  route: Route,
  activity: Activity,
  'circle-x': CircleX,
  fuel: Fuel,
  'heart-pulse': HeartPulse,
  hourglass: Hourglass,
  moon: Moon,
  rocket: Rocket,
  sun: Sun,
};

export function iconFor(name: string | undefined): LucideIcon {
  return (name && MAP[name]) || Bot;
}

export function iconNames(): string[] {
  return Object.keys(MAP);
}

interface IconProps extends LucideProps {
  name: string | undefined;
}

export function Icon({ name, ...rest }: IconProps) {
  const C = iconFor(name);
  return <C aria-hidden="true" {...rest} />;
}
