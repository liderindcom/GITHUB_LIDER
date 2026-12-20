import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeftRight, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { fetchMovimentacaoSku, fetchOpcoesMovimentacaoSku, type MovimentacaoSkuDB, type OpcaoSkuMovimentacao } from "@/api/movimentacao-sku";
import { PortalLayout } from "@/components/portal-layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { usePortal } from "@/context/portal-context";
import { brl, dataBR, numero } from "@/lib/format";

export const Route = createFileRoute("/_portal/movimentacoes")({
  head: () => ({ meta: [{ title: "Movimentação por SKU | Portal do Fornecedor" }] }),
  component: MovimentacoesPage,
});

function MovimentacoesPage() {
  const { codigoFornecedorAtivo, dadosFornecedorVersao } = usePortal();
  const [opcoes, setOpcoes] = useState<OpcaoSkuMovimentacao[]>([]);
  const [sku, setSku] = useState("");
  const [dias, setDias] = useState("30");
  const [loja, setLoja] = useState("todas");
  const [dados, setDados] = useState<MovimentacaoSkuDB | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    setSku(""); setLoja("todas"); setDados(null); setOpcoes([]);
    fetchOpcoesMovimentacaoSku({ data: { fornecedorCodigo: codigoFornecedorAtivo } })
      .then((r) => { if (ativo) setOpcoes(r); })
      .catch(() => { if (ativo) setErro("Não foi possível carregar os produtos."); });
    return () => { ativo = false; };
  }, [codigoFornecedorAtivo, dadosFornecedorVersao]);

  useEffect(() => {
    if (!sku) { setLoja("todas"); setDados(null); return; }
    let ativo = true; setCarregando(true); setErro("");
    fetchMovimentacaoSku({ data: { fornecedorCodigo: codigoFornecedorAtivo, sku, dias: Number(dias) } })
      .then((r) => { if (ativo) setDados(r); })
      .catch((e) => { if (ativo) { setDados(null); setErro(e instanceof Error ? e.message : "Falha ao consultar o SKU."); } })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [sku, dias, codigoFornecedorAtivo, dadosFornecedorVersao]);

  const lojasDisponiveis = useMemo(() => [...new Set([...(dados?.linhas?.map((item) => item.lojaId) ?? []), ...((dados?.estoquePorLoja ?? []).map((item) => item.lojaId))])].sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true })), [dados]);
  const linhasFiltradas = useMemo(() => (dados?.linhas ?? []).filter((item) => loja === "todas" || item.lojaId === loja), [dados, loja]);
  const estoqueSelecionado = useMemo(() => loja === "todas" ? dados?.estoqueAtual ?? 0 : (dados?.estoquePorLoja ?? []).find((item) => item.lojaId === loja)?.estoqueAtual ?? 0, [dados, loja]);
  const dataEstoqueSelecionada = useMemo(() => loja === "todas" ? dados?.dataEstoque ?? null : (dados?.estoquePorLoja ?? []).find((item) => item.lojaId === loja)?.dataEstoque ?? null, [dados, loja]);
  const posicoesDiarias = useMemo(() => {
    const porData = new Map<string, number>();
    for (const item of dados?.posicoesEstoque ?? []) {
      if (loja !== "todas" && item.lojaId !== loja) continue;
      porData.set(item.data, (porData.get(item.data) ?? 0) + item.estoqueAtual);
    }
    return [...porData].map(([data, estoqueAtual]) => ({ data, estoqueAtual })).sort((a,b)=>b.data.localeCompare(a.data));
  }, [dados, loja]);
  const totais = useMemo(() => linhasFiltradas.reduce((a, x) => ({ entradas:a.entradas+(x.entradas??0), valorEntradas:a.valorEntradas+(x.valorEntradas??0), vendas: a.vendas+x.vendas, faturamento:a.faturamento+x.faturamento, transferencias:a.transferencias+x.transferencias, devolucoes:a.devolucoes+(x.devolucoes??0), valorDevolucoes:a.valorDevolucoes+(x.valorDevolucoes??0), perdas:a.perdas+x.perdas, valorPerdas:a.valorPerdas+x.valorPerdas }), {entradas:0,valorEntradas:0,vendas:0,faturamento:0,transferencias:0,devolucoes:0,valorDevolucoes:0,perdas:0,valorPerdas:0}), [linhasFiltradas]);

  return <PortalLayout titulo="Movimentação por SKU" descricao="Consulte um produto por vez, em períodos de até 90 dias.">
    <div className="space-y-4">
      <Card className="shadow-panel"><CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-sm"><Search className="size-4 text-primary"/>Selecionar produto e loja</CardTitle></CardHeader><CardContent className="grid gap-3 md:grid-cols-[1fr_180px_220px]">
        <div className="space-y-1"><Label htmlFor="produto-movimentacao" className="text-xs">Produto do fornecedor</Label><select id="produto-movimentacao" value={sku} onChange={(event) => setSku(event.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm outline-none focus:ring-2 focus:ring-ring" disabled={!opcoes.length}><option value="">{opcoes.length ? "Selecione um produto" : "Carregando produtos..."}</option>{opcoes.map((p)=><option key={p.sku} value={p.sku}>{p.codigoRms || p.sku} · {p.descricao}{p.marca ? ` · ${p.marca}` : ""}</option>)}</select><p className="text-xs text-muted-foreground">{opcoes.length} produto(s) disponível(is).</p></div>
        <div className="space-y-1"><Label htmlFor="periodo-movimentacao" className="text-xs">Período</Label><select id="periodo-movimentacao" value={dias} onChange={(event) => setDias(event.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm outline-none focus:ring-2 focus:ring-ring">{[7,15,30,60,90].map((d)=><option key={d} value={String(d)}>Últimos {d} dias</option>)}</select></div>
        <div className="space-y-1"><Label htmlFor="loja-movimentacao" className="text-xs">Loja para análise</Label><select id="loja-movimentacao" value={loja} onChange={(event) => setLoja(event.target.value)} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm outline-none focus:ring-2 focus:ring-ring" disabled={!dados}><option value="todas">Todas as lojas</option>{lojasDisponiveis.map((lojaId) => <option key={lojaId} value={lojaId}>Loja {lojaId}</option>)}</select><p className="text-xs text-muted-foreground">{sku ? (dados ? "Selecione a unidade desejada." : "Carregando lojas...") : "Escolha primeiro um produto."}</p></div>
      </CardContent></Card>
      {erro && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{erro}</p>}
      {carregando && <p className="py-10 text-center text-sm text-muted-foreground">Consultando movimentações...</p>}
      {!sku && !carregando && <p className="py-12 text-center text-sm text-muted-foreground">Escolha um SKU para carregar a movimentação.</p>}
      {dados && !carregando && <Card className="shadow-panel"><CardHeader><CardTitle className="flex items-center gap-2 text-sm"><ArrowLeftRight className="size-4 text-primary"/>{dados.produto.descricao} · {dados.produto.codigoRms || dados.produto.sku}</CardTitle><p className="pt-2 text-xs text-muted-foreground">{dados.inicio && dados.fim ? `${dataBR(dados.inicio)} a ${dataBR(dados.fim)}` : "Sem movimentação no período"} · Estoque/inventário atual: {numero(estoqueSelecionado)} un{dataEstoqueSelecionada ? ` (${dataBR(dataEstoqueSelecionada)})` : ""}</p><p className="text-xs text-amber-700">Inventário histórico: aguardando carga dos ajustes. Devoluções serão exibidas quando a carga RMS possuir registros.</p></CardHeader><CardContent className="p-0"><div className="overflow-auto"><Table className="min-w-[1250px]"><TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Loja</TableHead><TableHead className="text-right">Entradas</TableHead><TableHead className="text-right">Valor entradas</TableHead><TableHead className="text-right">Vendas</TableHead><TableHead className="text-right">Faturamento</TableHead><TableHead className="text-right">Transferências</TableHead><TableHead className="text-right">Devoluções</TableHead><TableHead className="text-right">Perdas</TableHead><TableHead className="text-right">Valor perdas</TableHead></TableRow></TableHeader><TableBody>
        {linhasFiltradas.map((x)=><TableRow key={`${x.data}-${x.lojaId}`}><TableCell>{dataBR(x.data)}</TableCell><TableCell>Loja {x.lojaId}</TableCell><TableCell className="text-right">{numero(x.entradas??0)}</TableCell><TableCell className="text-right">{brl(x.valorEntradas??0)}</TableCell><TableCell className="text-right">{numero(x.vendas)}</TableCell><TableCell className="text-right">{brl(x.faturamento)}</TableCell><TableCell className="text-right">{numero(x.transferencias)}</TableCell><TableCell className="text-right">{numero(x.devolucoes??0)}</TableCell><TableCell className="text-right">{numero(x.perdas)}</TableCell><TableCell className="text-right">{brl(x.valorPerdas)}</TableCell></TableRow>)}
        {linhasFiltradas.length>0 && <TableRow className="font-semibold"><TableCell colSpan={2}>Total</TableCell><TableCell className="text-right">{numero(totais.entradas)}</TableCell><TableCell className="text-right">{brl(totais.valorEntradas)}</TableCell><TableCell className="text-right">{numero(totais.vendas)}</TableCell><TableCell className="text-right">{brl(totais.faturamento)}</TableCell><TableCell className="text-right">{numero(totais.transferencias)}</TableCell><TableCell className="text-right">{numero(totais.devolucoes)}</TableCell><TableCell className="text-right">{numero(totais.perdas)}</TableCell><TableCell className="text-right">{brl(totais.valorPerdas)}</TableCell></TableRow>}
        {!linhasFiltradas.length && <TableRow><TableCell colSpan={10} className="h-28 text-center text-muted-foreground">Nenhuma movimentação encontrada para a loja selecionada.</TableCell></TableRow>}
      </TableBody></Table></div></CardContent></Card>}
      {dados && !carregando && <Card className="shadow-panel"><CardHeader><CardTitle className="text-sm">Posição diária do estoque {loja === "todas" ? "— todas as lojas" : `— Loja ${loja}`}</CardTitle><p className="text-xs text-muted-foreground">Saldo físico registrado ao fim de cada carga disponível. Dias sem snapshot não são estimados.</p></CardHeader><CardContent className="p-0"><Table><TableHeader><TableRow><TableHead>Data da posição</TableHead><TableHead className="text-right">Estoque</TableHead></TableRow></TableHeader><TableBody>{posicoesDiarias.map((item)=><TableRow key={item.data}><TableCell>{dataBR(item.data)}</TableCell><TableCell className="text-right font-medium">{numero(item.estoqueAtual)} un</TableCell></TableRow>)}{!posicoesDiarias.length&&<TableRow><TableCell colSpan={2} className="h-24 text-center text-muted-foreground">Ainda não há snapshots para o período selecionado.</TableCell></TableRow>}</TableBody></Table></CardContent></Card>}
    </div>
  </PortalLayout>;
}
