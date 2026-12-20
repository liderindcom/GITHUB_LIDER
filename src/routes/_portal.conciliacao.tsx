import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AlertTriangle, CheckCircle2, Scale } from "lucide-react";
import { Fragment, useMemo, useState } from "react";

import { PortalLayout } from "@/components/portal-layout";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { usePortal } from "@/context/portal-context";
import { brl, dataBR, numero } from "@/lib/format";
import { globalDbCache } from "@/lib/mock-data";
import { formatarNumeroPedido } from "@/lib/pedido-numero";

const JANELA_DIAS = 90;

type AbaConciliacao = "divergencia" | "ok";

export const Route = createFileRoute("/_portal/conciliacao")({
  validateSearch: (search: Record<string, unknown>): { aba?: AbaConciliacao } => {
    const aba = search["aba"];
    if (aba === "ok" || aba === "divergencia") return { aba };
    return {};
  },
  head: () => ({
    meta: [
      { title: "Conciliação NF-e × Pedido | Portal do Fornecedor" },
      {
        name: "description",
        content:
          "Conciliação dos últimos 90 dias: divergências de preço, quantidade, pedido e eventos SEFAZ.",
      },
    ],
  }),
  component: ConciliacaoPage,
});

type TipoProblema = "preco" | "quantidade" | "pedido" | "prazo" | "sefaz";

type Problema = {
  tipo: TipoProblema;
  label: string;
  detalhe?: string;
};

type ItemConciliacao = {
  id: string;
  pedido: string;
  sku: string;
  descricaoXml: string;
  quantidadeXml: number;
  quantidadePedida: number;
  precoXml: number;
  precoPedido: number;
  problemas: Problema[];
};

type NotaConciliacao = {
  id: string;
  dataIso: string;
  dataLabel: string;
  agendaLabel: string;
  numeroNota: string;
  chaveNfe: string;
  pedidos: string[];
  destino: string;
  status: string;
  problemas: Problema[];
  itens: ItemConciliacao[];
};

const isoDate = (raw?: string | null) => {
  const m = String(raw ?? "").trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return m?.[1] ?? "";
};

function emissaoDaChaveNfe(chave?: string | null) {
  const d = String(chave ?? "").replace(/\D/g, "");
  if (d.length < 6) return "";
  const yy = Number(d.slice(2, 4));
  const mm = Number(d.slice(4, 6));
  if (!Number.isFinite(yy) || !Number.isFinite(mm) || mm < 1 || mm > 12) return "";
  const year = yy >= 70 ? 1900 + yy : 2000 + yy;
  return `${year}-${String(mm).padStart(2, "0")}-01`;
}

function dataDaNota(emissao?: string | null, chave?: string | null) {
  return isoDate(emissao) || emissaoDaChaveNfe(chave);
}

function rotuloDataNota(iso: string) {
  if (/^\d{4}-\d{2}-01$/.test(iso)) {
    const [ano, mes] = iso.split("-");
    return ano && mes ? `${mes}/${ano}` : iso;
  }
  return iso ? dataBR(iso) : "—";
}

function corteJanelaIso(ref: Date) {
  const d = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
  d.setDate(d.getDate() - (JANELA_DIAS - 1));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function dentroDosUltimosDias(iso: string, corte: string, hoje: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  if (/^\d{4}-\d{2}-01$/.test(iso)) {
    const [ano, mes] = iso.split("-").map(Number);
    if (!ano || !mes) return false;
    const fimMes = new Date(ano, mes, 0);
    const y = fimMes.getFullYear();
    const m = String(fimMes.getMonth() + 1).padStart(2, "0");
    const d = String(fimMes.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}` >= corte && iso <= hoje;
  }
  return iso >= corte && iso <= hoje;
}

function eventoSefaz(raw?: string | null) {
  const texto = String(raw ?? "").trim();
  const m = texto.match(/^(\d{3})\b(?:\s*[-–:]\s*(.*))?$/);
  if (!m?.[1]) return null;
  return { codigo: m[1], texto: (m[2] ?? texto).trim() || texto, bruto: texto };
}

function problemasDoItem(
  item: {
    pedido: string;
    quantidadeXml: number;
    quantidadePedida: number;
    precoXml: number;
    precoPedido: number;
    divergenciaPreco: number;
    divergenciaQuantidade: number;
    itemDesacordo: number;
  },
  sefaz: ReturnType<typeof eventoSefaz>,
): Problema[] {
  const lista: Problema[] = [];
  const pedido = String(item.pedido ?? "").trim();
  const qtdXml = Number(item.quantidadeXml) || 0;
  const qtdPed = Number(item.quantidadePedida) || 0;
  const precoXml = Number(item.precoXml) || 0;
  const precoPed = Number(item.precoPedido) || 0;
  const foraDoPedido = item.itemDesacordo === 1 || !pedido || (qtdPed <= 0 && qtdXml > 0);

  if (foraDoPedido) {
    lista.push({ tipo: "pedido", label: pedido ? "Fora do pedido" : "Sem pedido" });
  }
  if (item.divergenciaQuantidade === 1 || (qtdPed > 0 && qtdXml !== qtdPed)) {
    lista.push({ tipo: "quantidade", label: "Quantidade" });
  }
  if (item.divergenciaPreco === 1 || (precoPed > 0 && precoXml > precoPed + 0.005)) {
    lista.push({ tipo: "preco", label: "Preço" });
  }
  if (sefaz) {
    lista.push({
      tipo: "sefaz",
      label: `SEFAZ ${sefaz.codigo}`,
      detalhe: sefaz.bruto,
    });
  }
  return lista;
}

function ConciliacaoPage() {
  const { dadosFornecedorVersao } = usePortal();
  const { aba } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const abaAtual: AbaConciliacao = aba === "ok" ? "ok" : "divergencia";

  const notas = useMemo<NotaConciliacao[]>(() => {
    void dadosFornecedorVersao;
    const nfes = globalDbCache.nfePendentes ?? [];
    const itens = globalDbCache.conciliacao ?? [];
    const corte = corteJanelaIso(new Date());
    const hoje = new Date().toISOString().slice(0, 10);
    const itensPorChave = new Map<string, typeof itens>();
    for (const item of itens) {
      const lista = itensPorChave.get(item.chaveNfe) ?? [];
      lista.push(item);
      itensPorChave.set(item.chaveNfe, lista);
    }

    return nfes
      .map((nfe): NotaConciliacao | null => {
        const dataIso = dataDaNota(nfe.emissao, nfe.chaveNfe);
        if (!nfe.chaveNfe || !dentroDosUltimosDias(dataIso, corte, hoje)) return null;
        const itensNota = (itensPorChave.get(nfe.chaveNfe) ?? []).map((item) => ({
          id: item.id,
          pedido: item.pedido || "",
          sku: item.sku,
          descricaoXml: item.descricaoXml,
          quantidadeXml: item.quantidadeXml,
          quantidadePedida: item.quantidadePedida,
          precoXml: item.precoXml,
          precoPedido: item.precoPedido,
          problemas: problemasDoItem(item, null),
        }));
        const sefaz = eventoSefaz(nfe.situacaoDescricao);
        const problemas = [
          ...itensNota.flatMap((item) => item.problemas),
          ...(sefaz
            ? [{ tipo: "sefaz" as const, label: `SEFAZ ${sefaz.codigo}`, detalhe: sefaz.bruto }]
            : []),
        ];
        return {
          id: nfe.id,
          dataIso,
          dataLabel: rotuloDataNota(dataIso),
          agendaLabel: rotuloDataNota(isoDate(nfe.agendaPrevisao)),
          numeroNota: nfe.numeroNota || "—",
          chaveNfe: nfe.chaveNfe,
          pedidos: [...new Set(itensNota.map((item) => item.pedido).filter(Boolean))],
          destino: [nfe.destTipo, nfe.lojaId ? `Loja ${nfe.lojaId}` : ""].filter(Boolean).join(" · ") || "—",
          status: nfe.status || nfe.situacaoDescricao || "Pendente de recebimento",
          problemas,
          itens: itensNota,
        };
      })
      .filter((nota): nota is NotaConciliacao => nota !== null)
      .sort((a, b) => {
        const data = b.dataIso.localeCompare(a.dataIso);
        if (data) return data;
        const nota = b.numeroNota.localeCompare(a.numeroNota);
        if (nota) return nota;
        return b.itens.length - a.itens.length;
      });
  }, [dadosFornecedorVersao]);

  const comDivergencia = useMemo(
    () => notas.filter((nota) => nota.problemas.length > 0),
    [notas],
  );
  const ok = useMemo(() => notas.filter((nota) => nota.problemas.length === 0), [notas]);
  const divPreco = comDivergencia.filter((l) => l.problemas.some((p) => p.tipo === "preco")).length;
  const divQtd = comDivergencia.filter((l) => l.problemas.some((p) => p.tipo === "quantidade")).length;
  const divPedido = comDivergencia.filter((l) => l.problemas.some((p) => p.tipo === "pedido")).length;
  const divSefaz = comDivergencia.filter((l) => l.problemas.some((p) => p.tipo === "sefaz")).length;

  return (
    <PortalLayout
      titulo="Conciliação NF-e × Pedido"
      descricao={`Últimos ${JANELA_DIAS} dias. Divergência: preço (XML acima do pedido), quantidade, item fora do pedido e eventos SEFAZ. Preço XML menor que o pedido não é divergência.`}
    >
      <Tabs
        value={abaAtual}
        onValueChange={(value) => {
          navigate({
            search: value === "ok" ? { aba: "ok" } : {},
            replace: true,
          });
        }}
        className="space-y-4"
      >
        <TabsList className="grid w-full max-w-[420px] grid-cols-2">
          <TabsTrigger value="divergencia" className="gap-1.5">
            <AlertTriangle className="size-3.5" /> Com divergência
          </TabsTrigger>
          <TabsTrigger value="ok" className="gap-1.5">
            <CheckCircle2 className="size-3.5" /> OK
          </TabsTrigger>
        </TabsList>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          <Resumo
            titulo="Na janela"
            valor={numero(notas.length)}
            detalhe={`${JANELA_DIAS} dias · NF-e pendentes`}
          />
          <Resumo
            titulo="Com divergência"
            valor={numero(comDivergencia.length)}
            detalhe={`${numero(divPreco)} preço · ${numero(divQtd)} qtd · ${numero(divPedido)} pedido`}
          />
          <Resumo titulo="OK" valor={numero(ok.length)} detalhe="Sem divergência na janela" />
          <Resumo
            titulo="Eventos SEFAZ"
            valor={numero(divSefaz)}
            detalhe="Rejeição ou evento na NF-e"
          />
        </div>

        <TabsContent value="divergencia">
          <TabelaConciliacao
            titulo="Divergências e eventos SEFAZ"
            descricao="NF-e pendentes com preço, quantidade, pedido ou evento SEFAZ fora do esperado."
            linhas={comDivergencia}
            vazia={`Nenhuma divergência nos últimos ${JANELA_DIAS} dias.`}
          />
        </TabsContent>
        <TabsContent value="ok">
          <TabelaConciliacao
            titulo="Conciliações OK"
            descricao="NF-e pendentes com itens alinhados ao pedido, sem evento SEFAZ."
            linhas={ok}
            vazia={`Nenhuma conciliação OK nos últimos ${JANELA_DIAS} dias.`}
          />
        </TabsContent>
      </Tabs>
    </PortalLayout>
  );
}

function TabelaConciliacao({
  titulo,
  descricao,
  linhas: notas,
  vazia,
}: {
  titulo: string;
  descricao: string;
  linhas: NotaConciliacao[];
  vazia: string;
}) {
  const [busca, setBusca] = useState("");
  const [notaAberta, setNotaAberta] = useState<string | null>(null);
  const notasVisiveis = useMemo(() => {
    const termo = busca.trim().toLocaleLowerCase("pt-BR");
    if (!termo) return notas;
    return notas.filter((nota) =>
      [nota.numeroNota, nota.chaveNfe, nota.destino, nota.status, ...nota.pedidos]
        .join(" ")
        .toLocaleLowerCase("pt-BR")
        .includes(termo),
    );
  }, [notas, busca]);

  return (
    <Card className="shadow-panel">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Scale className="size-4 text-primary" /> {titulo}
        </CardTitle>
        <CardDescription>{descricao}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Input
          value={busca}
          onChange={(event) => setBusca(event.target.value)}
          placeholder="Buscar por NF-e, pedido, destino ou chave de acesso"
          className="max-w-xl"
        />
        <Table
          containerClassName="max-h-[560px] rounded-lg border border-border"
          className="border-separate border-spacing-0"
        >
          <TableHeader className="[&_th]:sticky [&_th]:top-0 [&_th]:z-20 [&_th]:bg-stone-100 [&_th]:shadow-sm">
            <TableRow className="bg-stone-100">
              <TableHead>Emissão</TableHead>
              <TableHead>NF-e</TableHead>
              <TableHead>Pedido(s)</TableHead>
              <TableHead>Destino</TableHead>
              <TableHead>Agenda</TableHead>
              <TableHead className="text-right">Itens</TableHead>
              <TableHead>Divergência</TableHead>
              <TableHead className="text-right">Detalhe</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {notasVisiveis.map((nota) => {
              const aberta = notaAberta === nota.id;
              return (
                <Fragment key={nota.id}>
                  <TableRow key={nota.id} className="cursor-pointer" onClick={() => setNotaAberta(aberta ? null : nota.id)}>
                    <TableCell className="whitespace-nowrap font-mono text-xs">{nota.dataLabel}</TableCell>
                    <TableCell className="font-mono text-xs">{nota.numeroNota}</TableCell>
                    <TableCell className="max-w-[180px] text-xs">
                      {nota.pedidos.length ? nota.pedidos.map(formatarNumeroPedido).join(", ") : "—"}
                    </TableCell>
                    <TableCell className="text-xs">{nota.destino}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs">{nota.agendaLabel}</TableCell>
                    <TableCell className="text-right text-xs">{numero(nota.itens.length)}</TableCell>
                    <TableCell>
                      <BadgesProblemas id={nota.id} problemas={nota.problemas} />
                    </TableCell>
                    <TableCell className="text-right text-xs text-primary">{aberta ? "Ocultar" : "Ver itens"}</TableCell>
                  </TableRow>
                  {aberta && (
                    <TableRow key={`${nota.id}-itens`} className="bg-muted/30 hover:bg-muted/30">
                      <TableCell colSpan={8} className="p-4">
                        <DetalheItens nota={nota} />
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
            {notasVisiveis.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
                  {vazia}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function BadgesProblemas({ id, problemas }: { id: string; problemas: Problema[] }) {
  const unicos = problemas.filter((problema, indice, lista) =>
    lista.findIndex((outro) => outro.tipo === problema.tipo && outro.label === problema.label) === indice,
  );
  if (unicos.length === 0) {
    return <Badge variant="outline" className="text-[10px]">OK</Badge>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {unicos.map((problema) => (
        <Badge
          key={`${id}-${problema.tipo}-${problema.label}`}
          variant={problema.tipo === "sefaz" ? "secondary" : "destructive"}
          className="text-[10px]"
          title={problema.detalhe}
        >
          {problema.label}
        </Badge>
      ))}
    </div>
  );
}

function DetalheItens({ nota }: { nota: NotaConciliacao }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
        <span>Chave: <span className="font-mono">{nota.chaveNfe}</span></span>
        <span>{nota.status}</span>
      </div>
      {nota.itens.length === 0 ? (
        <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
          A NF-e ainda não possui itens XML disponíveis para conciliação.
        </p>
      ) : (
        <Table containerClassName="rounded-md border bg-background">
          <TableHeader>
            <TableRow>
              <TableHead>Pedido</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Descrição no XML</TableHead>
              <TableHead className="text-right">Qtd. XML</TableHead>
              <TableHead className="text-right">Qtd. pedido</TableHead>
              <TableHead className="text-right">Preço XML</TableHead>
              <TableHead className="text-right">Preço pedido</TableHead>
              <TableHead>Divergência</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {nota.itens.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-mono text-xs">{item.pedido ? formatarNumeroPedido(item.pedido) : "—"}</TableCell>
                <TableCell className="font-mono text-xs">{item.sku || "—"}</TableCell>
                <TableCell className="max-w-[280px] text-xs">{item.descricaoXml || "—"}</TableCell>
                <TableCell className="text-right text-xs">{numero(item.quantidadeXml)}</TableCell>
                <TableCell className="text-right text-xs">{numero(item.quantidadePedida)}</TableCell>
                <TableCell className="text-right text-xs">{brl(item.precoXml)}</TableCell>
                <TableCell className="text-right text-xs">{brl(item.precoPedido)}</TableCell>
                <TableCell><BadgesProblemas id={item.id} problemas={item.problemas} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

function Resumo({ titulo, valor, detalhe }: { titulo: string; valor: string; detalhe: string }) {
  return (
    <Card className="shadow-panel">
      <CardContent className="flex items-center justify-between gap-3 p-4">
        <div>
          <p className="text-xs font-medium text-muted-foreground">{titulo}</p>
          <p className="font-display text-2xl font-bold">{valor}</p>
          <p className="text-[0.65rem] text-muted-foreground">{detalhe}</p>
        </div>
        <Scale className="size-5 text-primary" />
      </CardContent>
    </Card>
  );
}
