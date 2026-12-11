import {
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  ClipboardCheck,
  CreditCard,
  Dumbbell,
  LayoutDashboard,
  MessageSquare,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Role } from "@/features/auth/roles";

export type NavigationItem = {
  href: string;
  label: string;
  Icon: LucideIcon;
};

type NavigationDefinition = {
  href: string;
  label: Partial<Record<Role, string>> & { default: string };
  Icon: LucideIcon;
  roles: Role[];
  desktopPrimary?: Role[];
  mobilePrimary?: Role[];
};

const ALL_ROLES: Role[] = ["ADMIN", "PROVIDER", "CLIENT"];
const STAFF_ROLES: Role[] = ["ADMIN", "PROVIDER"];

const NAVIGATION: NavigationDefinition[] = [
  { href: "/app", label: { default: "Início" }, Icon: LayoutDashboard, roles: ALL_ROLES, desktopPrimary: ALL_ROLES, mobilePrimary: ALL_ROLES },
  { href: "/clients", label: { default: "Alunos" }, Icon: Users, roles: STAFF_ROLES, desktopPrimary: STAFF_ROLES, mobilePrimary: STAFF_ROLES },
  { href: "/client-tasks", label: { default: "Treinos" }, Icon: Dumbbell, roles: ALL_ROLES, desktopPrimary: ALL_ROLES, mobilePrimary: ALL_ROLES },
  { href: "/calendar", label: { default: "Calendário" }, Icon: Calendar, roles: ALL_ROLES, desktopPrimary: ALL_ROLES, mobilePrimary: ALL_ROLES },
  { href: "/client-assessments", label: { default: "Avaliações" }, Icon: ClipboardCheck, roles: ALL_ROLES, desktopPrimary: ["CLIENT"], mobilePrimary: [] },
  { href: "/feedback", label: { default: "Mensagens" }, Icon: MessageSquare, roles: ALL_ROLES, desktopPrimary: ALL_ROLES, mobilePrimary: ["CLIENT"] },
  { href: "/exercises", label: { default: "Exercícios" }, Icon: BookOpen, roles: STAFF_ROLES },
  { href: "/heatmap", label: { ADMIN: "Relatórios", PROVIDER: "Relatórios", CLIENT: "Progresso", default: "Relatórios" }, Icon: BarChart3, roles: ALL_ROLES },
  { href: "/leaderboard", label: { default: "Ranking" }, Icon: Trophy, roles: ALL_ROLES },
  { href: "/conquistas", label: { default: "Conquistas" }, Icon: Award, roles: ALL_ROLES },
  { href: "/subscription", label: { default: "Assinatura" }, Icon: CreditCard, roles: STAFF_ROLES },
  { href: "/profile", label: { default: "Perfil" }, Icon: UserRound, roles: ALL_ROLES },
];

function toItem(definition: NavigationDefinition, role: Role): NavigationItem {
  return {
    href: definition.href,
    label: definition.label[role] ?? definition.label.default,
    Icon: definition.Icon,
  };
}

export function getDesktopPrimaryNavigation(role: Role): NavigationItem[] {
  return NAVIGATION
    .filter((item) => item.roles.includes(role) && item.desktopPrimary?.includes(role))
    .map((item) => toItem(item, role));
}

export function getMobilePrimaryNavigation(role: Role): NavigationItem[] {
  return NAVIGATION
    .filter((item) => item.roles.includes(role) && item.mobilePrimary?.includes(role))
    .map((item) => toItem(item, role));
}

export function getMoreNavigation(role: Role): NavigationItem[] {
  return NAVIGATION
    .filter((item) => item.roles.includes(role) && !item.desktopPrimary?.includes(role))
    .map((item) => toItem(item, role));
}

export function getMobileMoreNavigation(role: Role): NavigationItem[] {
  return NAVIGATION
    .filter((item) => item.roles.includes(role) && !item.mobilePrimary?.includes(role))
    .map((item) => toItem(item, role));
}

export function isNavigationItemActive(pathname: string, href: string): boolean {
  return pathname === href || (href !== "/app" && pathname.startsWith(`${href}/`));
}

