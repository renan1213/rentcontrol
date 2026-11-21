import {
  Building2,
  ChartColumn,
  CircleDollarSign,
  FileText,
  Landmark,
  LayoutDashboard,
  ReceiptText,
  Settings,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";

export type NavigationItem = {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
};

export type NavigationGroup = {
  title: string;
  items: NavigationItem[];
};

export const NAVIGATION_GROUPS: NavigationGroup[] = [
  {
    title: "Visão geral",
    items: [{ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Gestão imobiliária",
    items: [
      { label: "Imóveis", href: "/imoveis", icon: Building2 },
      { label: "Proprietários", href: "/proprietarios", icon: Landmark },
      { label: "Inquilinos", href: "/inquilinos", icon: Users },
      { label: "Contratos", href: "/contratos", icon: FileText },
    ],
  },
  {
    title: "Financeiro",
    items: [
      { label: "Cobranças", href: "/cobrancas", icon: ReceiptText },
      { label: "Pagamentos", href: "/pagamentos", icon: CircleDollarSign },
      { label: "Receitas", href: "/receitas", icon: TrendingUp },
      { label: "Despesas", href: "/despesas", icon: TrendingDown },
      { label: "Relatórios", href: "/relatorios", icon: ChartColumn },
    ],
  },
  {
    title: "Sistema",
    items: [{ label: "Configurações", href: "/configuracoes", icon: Settings }],
  },
];
