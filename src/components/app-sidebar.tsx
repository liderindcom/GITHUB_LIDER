import { Link, useRouterState } from "@tanstack/react-router";
import {
  CalendarClock,
  BadgeDollarSign,
  BadgePercent,
  FileSpreadsheet,
  KeyRound,
  LayoutDashboard,
  LineChart,
  LogOut,
  PackagePlus,
  PackageCheck,
  Percent,
  ReceiptText,
  Tags,
  ShoppingCart,
  Wallet,
  TrendingDown,
  AlertTriangle,
  Users,
  ShieldCheck,
  ClipboardCheck,
  Scale,
  TrendingUp,
  Coins,
  ClipboardList,
  BarChart3,
  Store,
  ArrowLeftRight,
} from "lucide-react";

import { LiderLogo } from "@/components/lider-logo";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { usePortal } from "@/context/portal-context";
import { prefetchVendasAnual } from "@/lib/vendas-anual-cache";
import { fornecedorAcessoRestrito } from "@/lib/acordo-acesso";

const itens = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Pedidos", url: "/pedidos", icon: ShoppingCart },
  { title: "Acordo Fill Rate", url: "/acordo-fillrate", icon: ClipboardCheck },
  { title: "Agenda Promotor", url: "/agenda-promotores", icon: CalendarClock },
  { title: "Vendas Sell-out", url: "/vendas", icon: LineChart },
  { title: "Vendas por Loja", url: "/vendas-loja", icon: Store },
  { title: "Vendas Anual", url: "/vendas-anual", icon: TrendingUp },
  {
    title: "Catálogo Comercial",
    url: "/catalogo-comercial",
    icon: PackagePlus,
  },
  { title: "Estoque", url: "/estoque", icon: PackageCheck },
  { title: "Movimentação por SKU", url: "/movimentacoes", icon: ArrowLeftRight },
  {
    title: "Ruptura e Perda Venda",
    url: "/ruptura-venda",
    icon: AlertTriangle,
  },
  { title: "Perdas Físicas", url: "/perdas", icon: TrendingDown },
  { title: "Relatório MIX", url: "/relatorio-mix", icon: FileSpreadsheet },
  { title: "Preço Concorrência", url: "/precos", icon: BadgeDollarSign },
  { title: "Tabela de Preço (Sistema)", url: "/preco-sistema", icon: Coins },
  { title: "Share de Vendas", url: "/representatividade", icon: Percent },
  { title: "Sugestão Compra", url: "/sugestao-compra", icon: PackagePlus },
  { title: "Ofertas e Rebaixas", url: "/ofertas-rebaixas", icon: Tags },
  { title: "Classificação", url: "/classificacao", icon: Tags },
  { title: "Logística", url: "/logistica", icon: CalendarClock },
  { title: "Conciliação NF-e", url: "/conciliacao", icon: Scale },
  { title: "Contas a Receber", url: "/contas-receber", icon: ReceiptText },
  { title: "Financeiro", url: "/financeiro", icon: Wallet },
  { title: "Rentabilidade", url: "/rentabilidade", icon: BarChart3 },
  { title: "Corrigir senha", url: "/corrigir-senha", icon: KeyRound },
  { title: "Usuários", url: "/usuarios", icon: Users },
  { title: "Acordo de acesso", url: "/acordo-acesso", icon: BadgePercent },
  { title: "Aprovação de Preços", url: "/admin-precos", icon: ShieldCheck },
  {
    title: "Acesso Fornecedores (Admin)",
    url: "/admin-fornecedores",
    icon: Tags,
  },
  {
    title: "Acordo de acesso",
    url: "/admin-acordo-acesso",
    icon: BadgePercent,
  },
  { title: "Usuários Administrativos", url: "/admin-usuarios", icon: Users },
  {
    title: "Controle de Promotores",
    url: "/controle-promotores",
    icon: ClipboardList,
  },
  {
    title: "Indicadores por Fornecedor",
    url: "/indicadores-fornecedores",
    icon: BarChart3,
  },
] as const;

const urlsMenuLider = new Set([
  "/rentabilidade",
  "/admin-precos",
  "/admin-fornecedores",
  "/admin-acordo-acesso",
  "/admin-usuarios",
  "/controle-promotores",
  "/indicadores-fornecedores",
]);

import { useState, useEffect, useMemo } from "react";

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const {
    fornecedor,
    sair,
    usuarioInterno,
    usuarioFornecedor,
    codigoFornecedorAtivo,
    dadosFornecedorVersao,
  } = usePortal();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    void prefetchVendasAnual(codigoFornecedorAtivo, dadosFornecedorVersao).catch((erro) => {
      console.error("Erro ao pré-carregar vendas anual do fornecedor:", erro);
    });
  }, [codigoFornecedorAtivo, dadosFornecedorVersao]);

  const displayNome = mounted ? fornecedor.nome : "Carregando fornecedor...";
  const displayCodigo = mounted ? fornecedor.codigo : "—";
  const acessoRestrito = !usuarioInterno && fornecedorAcessoRestrito(fornecedor);

  const itensVisiveis = useMemo(() => {
    const precisaTrocar = Boolean(usuarioFornecedor?.precisaTrocarSenha) && !usuarioInterno;
    return itens.filter((item) => {
      if (precisaTrocar) {
        return item.url === "/corrigir-senha";
      }
      if (acessoRestrito) {
        return item.url === "/dashboard" || item.url === "/acordo-acesso";
      }
      if (
        item.url === "/admin-fornecedores" ||
        item.url === "/admin-precos" ||
        item.url === "/admin-acordo-acesso" ||
        item.url === "/controle-promotores" ||
        item.url === "/indicadores-fornecedores" ||
        item.url === "/rentabilidade"
      ) {
        return usuarioInterno !== null;
      }
      if (item.url === "/admin-usuarios") {
        return usuarioInterno !== null && usuarioInterno.role === "admin";
      }
      if (
        item.url === "/usuarios" ||
        item.url === "/acordo-acesso" ||
        item.url === "/corrigir-senha"
      ) {
        return usuarioInterno === null;
      }
      return true;
    });
  }, [acessoRestrito, usuarioInterno, usuarioFornecedor?.precisaTrocarSenha]);

  const itensFornecedor = useMemo(
    () => itensVisiveis.filter((item) => !urlsMenuLider.has(item.url)),
    [itensVisiveis],
  );
  const itensLider = useMemo(
    () => itensVisiveis.filter((item) => urlsMenuLider.has(item.url)),
    [itensVisiveis],
  );

  const renderItem = (item: (typeof itens)[number], menuLider = false) => (
    <SidebarMenuItem key={item.url}>
      <SidebarMenuButton
        asChild
        isActive={pathname === item.url}
        tooltip={item.title}
        className={
          menuLider
            ? "text-amber-800/90 hover:bg-amber-500/15 hover:text-amber-950 data-[active=true]:bg-amber-500/20 data-[active=true]:text-amber-950 dark:text-amber-100/90 dark:hover:bg-amber-400/15 dark:hover:text-amber-50 dark:data-[active=true]:bg-amber-400/20 dark:data-[active=true]:text-amber-50"
            : undefined
        }
      >
        <Link to={item.url} className="flex items-center gap-2">
          <item.icon className="size-4" />
          <span>{item.title}</span>
        </Link>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );

  return (
    <Sidebar variant="floating" collapsible="icon" className="border-none">
      <SidebarHeader className="px-3 py-4">
        <div className={collapsed ? "flex justify-center" : "flex min-w-0 flex-col gap-1.5"}>
          {collapsed ? (
            <LiderLogo variant="mark" priority />
          ) : (
            <>
              <LiderLogo variant="full" priority className="h-8 max-w-[11rem]" />
              <p className="truncate pl-0.5 text-[0.7rem] font-medium text-sidebar-foreground/60">
                Portal do Fornecedor
              </p>
            </>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-[0.65rem] uppercase tracking-[0.2em]">
            Navegação
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>{itensFornecedor.map((item) => renderItem(item))}</SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {usuarioInterno && itensLider.length > 0 ? (
          <SidebarGroup className="mx-2 mb-2 w-auto rounded-xl border border-amber-500/25 bg-amber-500/10 p-2 dark:border-amber-400/20 dark:bg-amber-400/10">
            <SidebarGroupLabel className="h-auto min-h-8 flex-col items-start justify-center gap-0.5 px-2 py-1 text-[0.62rem] font-bold uppercase tracking-[0.16em] text-amber-800 dark:text-amber-200">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="size-3.5" />
                Área interna · Líder
              </span>
              <span className="text-[0.56rem] font-medium normal-case tracking-normal text-amber-800/70 dark:text-amber-200/70">
                Visível somente para a equipe interna
              </span>
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>{itensLider.map((item) => renderItem(item, true))}</SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ) : null}
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        {!collapsed && (
          <div className="px-2 pb-1">
            {usuarioInterno ? (
              <>
                <p className="truncate text-xs font-bold text-primary flex items-center gap-1">
                  <ShieldCheck className="size-3.5" /> {usuarioInterno.nome}
                </p>
                <p className="truncate text-[10px] text-sidebar-foreground/60 uppercase">
                  {usuarioInterno.role === "admin" ? "Administrador" : "Colaborador"}
                </p>
              </>
            ) : (
              <>
                <p className="truncate text-xs font-medium">{displayNome}</p>
                <p className="truncate text-xs text-sidebar-foreground/70">{displayCodigo}</p>
              </>
            )}
          </div>
        )}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={sair} tooltip="Sair">
              <LogOut className="size-4" />
              <span>Sair</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
