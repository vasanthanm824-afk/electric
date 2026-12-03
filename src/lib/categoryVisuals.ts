import {
  BatteryCharging,
  Cable,
  CircleGauge,
  Cpu,
  Fan,
  Flame,
  LampFloor,
  Lightbulb,
  Network,
  Package,
  Plug,
  Radio,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sun,
  ToggleRight,
  Wrench,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export interface CategoryVisual {
  icon: LucideIcon;
  from: string;
  to: string;
  accentHex: string;
  badgeText: string;
}

const DEFAULT_VISUAL: CategoryVisual = {
  icon: Zap,
  from: 'from-cyan-500/20',
  to: 'to-blue-600/20',
  accentHex: '#00D2FF',
  badgeText: 'Electrical',
};

export const CATEGORY_VISUALS: Record<string, CategoryVisual> = {
  'wires-cables': {
    icon: Cable,
    from: 'from-cyan-500/25',
    to: 'to-blue-700/25',
    accentHex: '#00D2FF',
    badgeText: 'Conductors',
  },
  'switches-sockets': {
    icon: ToggleRight,
    from: 'from-indigo-500/25',
    to: 'to-cyan-500/25',
    accentHex: '#38BDF8',
    badgeText: 'Modular',
  },
  'mcb-rccb-distribution': {
    icon: ShieldCheck,
    from: 'from-amber-500/25',
    to: 'to-orange-600/25',
    accentHex: '#FFB020',
    badgeText: 'Protection',
  },
  lighting: {
    icon: Lightbulb,
    from: 'from-yellow-400/25',
    to: 'to-amber-500/25',
    accentHex: '#FACC15',
    badgeText: 'LED',
  },
  'fans-ventilation': {
    icon: Fan,
    from: 'from-sky-500/25',
    to: 'to-teal-500/25',
    accentHex: '#0EA5E9',
    badgeText: 'Airflow',
  },
  'conduits-accessories': {
    icon: Package,
    from: 'from-slate-500/25',
    to: 'to-cyan-600/25',
    accentHex: '#64748B',
    badgeText: 'Routing',
  },
  'plugs-tops-extensions': {
    icon: Plug,
    from: 'from-blue-500/25',
    to: 'to-violet-600/25',
    accentHex: '#60A5FA',
    badgeText: 'Power Tap',
  },
  'motor-pump-accessories': {
    icon: CircleGauge,
    from: 'from-emerald-500/25',
    to: 'to-cyan-600/25',
    accentHex: '#10B981',
    badgeText: 'Drives',
  },
  'electrical-protection-control': {
    icon: ShieldAlert,
    from: 'from-rose-500/25',
    to: 'to-amber-500/25',
    accentHex: '#FB7185',
    badgeText: 'Control',
  },
  'distribution-panel-accessories': {
    icon: Server,
    from: 'from-indigo-500/25',
    to: 'to-slate-600/25',
    accentHex: '#818CF8',
    badgeText: 'Panels',
  },
  'earthing-lightning-protection': {
    icon: Zap,
    from: 'from-amber-400/25',
    to: 'to-yellow-600/25',
    accentHex: '#F59E0B',
    badgeText: 'Earthing',
  },
  'tools-testers': {
    icon: Wrench,
    from: 'from-orange-500/25',
    to: 'to-red-600/25',
    accentHex: '#F97316',
    badgeText: 'Diagnostics',
  },
  'industrial-switchgear': {
    icon: Cpu,
    from: 'from-blue-600/25',
    to: 'to-indigo-700/25',
    accentHex: '#3B82F6',
    badgeText: 'Industrial',
  },
  'communication-networking': {
    icon: Network,
    from: 'from-teal-500/25',
    to: 'to-emerald-600/25',
    accentHex: '#14B8A6',
    badgeText: 'Data',
  },
  'doorbells-security': {
    icon: Radio,
    from: 'from-purple-500/25',
    to: 'to-indigo-600/25',
    accentHex: '#A855F7',
    badgeText: 'Security',
  },
  'heating-appliances-electrical': {
    icon: Flame,
    from: 'from-orange-500/25',
    to: 'to-amber-600/25',
    accentHex: '#EA580C',
    badgeText: 'Thermal',
  },
  'solar-power-backup': {
    icon: Sun,
    from: 'from-amber-400/25',
    to: 'to-emerald-500/25',
    accentHex: '#FBBF24',
    badgeText: 'Solar',
  },
  'battery-ups-accessories': {
    icon: BatteryCharging,
    from: 'from-emerald-500/25',
    to: 'to-lime-600/25',
    accentHex: '#22C55E',
    badgeText: 'Backup',
  },
  'electrical-hardware-consumables': {
    icon: Package,
    from: 'from-cyan-600/25',
    to: 'to-slate-600/25',
    accentHex: '#06B6D4',
    badgeText: 'Hardware',
  },
  'outdoor-utility-lighting': {
    icon: LampFloor,
    from: 'from-yellow-500/25',
    to: 'to-sky-600/25',
    accentHex: '#EAB308',
    badgeText: 'Outdoor',
  },
};

export function getCategoryVisual(slug?: string | null): CategoryVisual {
  if (!slug) return DEFAULT_VISUAL;
  return CATEGORY_VISUALS[slug] ?? DEFAULT_VISUAL;
}
