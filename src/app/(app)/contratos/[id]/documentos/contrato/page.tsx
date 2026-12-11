import type { JSX, ReactNode } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getContract } from "@/app/(app)/contratos/actions";
import { createClient } from "@/lib/supabase/server";
import { formatBRL } from "@/lib/format/currency";
import { formatDateBR } from "@/lib/format/date";
import { currencyToWords } from "@/lib/format/currency-words";
import { clean, formatAddress, formatCpfCnpj, longDateBR, titleCase } from "@/lib/format/document-text";
import { PrintButton } from "@/components/documents/print-button";
import "@/components/documents/document-print.css";

type Props = { params: Promise<{ id: string }> };
type DocData = Record<string, string> | null | undefined;
type Person = { full_name: string; document: string | null; document_data: DocData };

const val = (obj: DocData, key: string, fallback = ""): string => clean(obj?.[key]) || fallback;

const OBLIGATIONS = [
  "manter o objeto da locação no mais perfeito estado de conservação e limpeza, para assim o restituir ao LOCADOR, quando finda ou rescindida a locação, correndo por sua conta exclusiva as despesas necessárias para esse fim, notadamente, as que se referem à conservação de pinturas, portas comuns, fechaduras, trincos, puxadores, vitrais e vidraças, lustres, instalações elétricas, torneiras, aparelhos sanitários e quaisquer outras, inclusive obrigando-se a pintá-lo novamente em sua desocupação, com tintas e cores iguais às existentes; tudo de acordo com o laudo de vistoria, assinado e anexado a este contrato, fazendo parte integrante do mesmo;",
  "não fazer instalação, adaptação, obra ou benfeitoria, inclusive colocação de luminosos, placas, letreiros e cartazes, sem prévia autorização, por escrito, do LOCADOR;",
  "não transferir este contrato, não sublocar, não ceder ou emprestar, sob qualquer pretexto, e de igual forma não alterar a destinação da locação, não constituindo o decurso do tempo, por si só, na demora do LOCADOR em reprimir a infração, assentimento à mesma;",
  "encaminhar ao LOCADOR todas as notificações, avisos ou intimações dos poderes públicos que forem entregues no imóvel, sob pena de responder pelas multas, correção monetária e penalidades decorrentes do atraso no pagamento ou satisfação no cumprimento de determinações por aqueles poderes;",
  "no caso de qualquer obra, reforma ou adaptação, devidamente autorizada pelo LOCADOR, repor por ocasião da entrega efetiva das chaves do imóvel locado seu estado primitivo, não podendo exigir qualquer indenização;",
  "facultar ao LOCADOR ou ao seu representante legal examinar ou vistoriar o imóvel sempre que for para tanto solicitado, bem como, no caso de o imóvel ser colocado à venda, permitir que interessados o visitem;",
  "na entrega do prédio, verificando-se infração pelo LOCATÁRIO de quaisquer das cláusulas que compõem este contrato, e que o prédio necessite de algum conserto ou reparo, ficará o mesmo LOCATÁRIO pagando o aluguel enquanto o imóvel permanecer impossibilitado de locação;",
  "o contrato de locação passa a vigorar a partir do momento da celebração e autenticação do presente contrato, e encerra-se com a efetiva entrega das chaves do imóvel ao Escritório de Advocacia Dr. Carlos Henrique Carvalho, localizado na Rua Deputado Vicente Ribeiro, nº 478, onde receberá documento de recibo de entrega de chaves;",
  "as contas de energia, de água e esgoto deverão ser de titularidade do LOCATÁRIO deste contrato, não permitindo assim a titularidade de um terceiro (nem mesmo o fiador);",
  "o LOCADOR ou seu representante poderão recusar-se a receber as chaves do imóvel caso o LOCATÁRIO não tenha apresentado o pedido de corte e quitado as contas de água, esgoto e energia, continuando assim vigente o contrato de locação enquanto não quitadas as referidas obrigações;",
  "findo o contrato, o LOCADOR mandará fazer uma vistoria no prédio locado, a fim de verificar se o mesmo se acha nas condições em que foi recebido pelo LOCATÁRIO.",
];

export default async function ContractDocumentPage({ params }: Props): Promise<JSX.Element> {
  await connection();
  const { id } = await params;
  const { data: contract } = await getContract(id);
  if (!contract) notFound();
  const supabase = await createClient();
  const [{ data: property }, { data: tenant }] = await Promise.all([
    supabase.from("properties").select("*").eq("id", contract.property_id).single(),
    supabase.from("tenants").select("*").eq("id", contract.tenant_id).single(),
  ]);
  if (!property || !tenant) notFound();

  let owner: Person | null = null;
  if (property.property_owner_id) {
    const { data } = await supabase
      .from("property_owners")
      .select("full_name,document,document_data")
      .eq("id", property.property_owner_id)
      .maybeSingle();
    owner = data as Person | null;
  }
  const locatario = tenant as Person;
  const od = owner?.document_data;
  const td = locatario.document_data;
  const cd = contract.document_data as DocData;

  // Campos obrigatórios sem dado viram linha em branco (para preencher à mão) e entram no aviso da tela.
  const missing: string[] = [];
  const fill = (label: string, value: string): ReactNode => {
    if (value) return value;
    missing.push(label);
    return <span className="doc-blank" />;
  };

  const locadorNome = owner ? owner.full_name.toUpperCase() : null;
  const ownerIsCompany = val(od, "person_type") === "company"
    || (owner?.document?.replace(/\D/g, "").length ?? 0) === 14;
  const locatarioNome = locatario.full_name.toUpperCase();
  const address = formatAddress(property) || titleCase(property.title);
  const guarantee = val(cd, "guarantee_type", "none");
  const purpose = val(cd, "purpose", "RESIDENCIAL").toUpperCase();
  const index = val(cd, "adjustment_index", "IGPM");
  const signCity = val(cd, "city", property.city ? `${titleCase(property.city)}-${clean(property.state).toUpperCase()}` : "");
  const today = new Date().toISOString().slice(0, 10);
  const birth = val(td, "birth_date");

  const locadorClause = (
    <>
      <strong>{locadorNome ?? fill("Locador (vincule um proprietário ao imóvel)", "")}</strong>,{" "}
      {ownerIsCompany ? (
        <>
          pessoa jurídica, inscrita no CNPJ sob nº {fill("CNPJ do locador", formatCpfCnpj(owner?.document))}, com sede em{" "}
          {fill("Endereço da empresa locadora", val(od, "address"))}.
        </>
      ) : (
        <>
          {val(od, "nationality", "brasileiro(a)")}, {fill("Estado civil do locador", val(od, "marital_status"))},{" "}
          {fill("Profissão do locador", val(od, "profession"))}, portador(a) do RG nº {fill("RG do locador", val(od, "rg"))},
          inscrito(a) no CPF sob nº {fill("CPF do locador", formatCpfCnpj(owner?.document))}, residente e domiciliado(a) na{" "}
          {fill("Endereço do locador", val(od, "address"))}.
        </>
      )}
    </>
  );
  const locatarioClause = (
    <>
      <strong>{locatarioNome}</strong>, {val(td, "nationality", "brasileiro(a)")}, {fill("Estado civil do locatário", val(td, "marital_status"))},{" "}
      {fill("Profissão do locatário", val(td, "profession"))}, portador(a) do RG nº {fill("RG do locatário", val(td, "rg"))},
      inscrito(a) no CPF sob nº {fill("CPF do locatário", formatCpfCnpj(locatario.document))}, nascido(a) em{" "}
      {fill("Data de nascimento do locatário", birth ? formatDateBR(birth) : "")}, natural de{" "}
      {fill("Naturalidade do locatário", titleCase(val(td, "birthplace")))}, residente e domiciliado(a) na{" "}
      {fill("Endereço do locatário", val(td, "address"))}.
    </>
  );

  const guaranteeDetails = val(cd, "guarantee_details");
  const guaranteeClause =
    guarantee === "fiador" ? (
      <>
        <p>
          Em garantia ao fiel cumprimento de cada uma das obrigações assumidas neste contrato, e especialmente do pagamento dos aluguéis, assinam o presente instrumento, na qualidade de fiadores{guaranteeDetails ? <> ({guaranteeDetails})</> : null}, anteriormente qualificados, e principais pagadores do LOCATÁRIO, obrigando-se solidariamente com este no cumprimento das cláusulas e condições desta avença e renunciando expressamente ao disposto no artigo 1.491 do Código Civil, sendo que tal responsabilidade perdurará até a entrega efetiva das chaves do imóvel, inclusive ocorrendo a hipótese prevista no parágrafo único da cláusula décima, e é extensiva a toda e qualquer modificação na locação resultante da aplicação do texto legal, ou acordo entre as partes:
        </p>
        <p className="doc-sub">a) Os fiadores declaram expressamente reconhecer que sua responsabilidade perdurará até a entrega das chaves, renunciando à faculdade contida no artigo 1.500 do Código Civil;</p>
        <p className="doc-sub">b) No caso de morte, falência ou insolvência dos fiadores, obriga-se o LOCATÁRIO a dar substituto idôneo, a critério do LOCADOR, dentro de 30 dias, sob pena de incorrer em grave infração contratual com consequente despejo.</p>
      </>
    ) : guarantee === "caucao" ? (
      <p>Em garantia do fiel cumprimento das obrigações assumidas neste contrato, o LOCATÁRIO oferece caução{guaranteeDetails ? <>: {guaranteeDetails}</> : ""}, a ser restituída ao final da locação, após a vistoria e a quitação de todos os débitos decorrentes do contrato.</p>
    ) : guarantee === "seguro" ? (
      <p>Em garantia do fiel cumprimento das obrigações assumidas neste contrato, o LOCATÁRIO contrata seguro de fiança locatícia{guaranteeDetails ? <>: {guaranteeDetails}</> : ""}, obrigando-se a mantê-lo vigente durante todo o prazo da locação.</p>
    ) : (
      <p>A presente locação não conta com garantia locatícia, respondendo o LOCATÁRIO pessoalmente pelo cumprimento de todas as obrigações assumidas neste contrato.</p>
    );

  const roman = (n: number): string => ["I","II","III","IV","V","VI","VII","VIII","IX","X","XI","XII","XIII","XIV","XV","XVI"][n - 1];
  const clause = (n: number, title: string): ReactNode => <h2><span>{roman(n)})</span> {title}</h2>;

  return (
    <main className="min-h-screen bg-slate-100 p-4 sm:p-8">
      <div className="document-toolbar mx-auto mb-4 max-w-[210mm] space-y-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-slate-700">Contrato preenchido com os dados cadastrados. Confira antes de assinar.</p>
          <PrintButton />
        </div>
        {missing.length > 0 && (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <strong>Dados que faltam no cadastro (aparecem como linha em branco no contrato):</strong>
            <ul className="mt-1 list-disc pl-5">
              {[...new Set(missing)].map((item) => <li key={item}>{item}</li>)}
            </ul>
            <p className="mt-1">Preencha em Proprietários, Inquilinos ou no Contrato e atualize esta página, ou complete a caneta depois de imprimir.</p>
          </div>
        )}
      </div>

      <article className="document-page contract">
        <h1>CONTRATO DE LOCAÇÃO</h1>

        {clause(1, "LOCADOR:")}
        <p>{locadorClause}</p>

        {clause(2, "LOCATÁRIO(S):")}
        <p>{locatarioClause}</p>

        <h2 className="doc-guarantee">
          <span>III)</span> FIADORES ( {guarantee === "fiador" ? "X" : " "} ) &nbsp; CAUÇÃO ( {guarantee === "caucao" ? "X" : " "} ) &nbsp; SEGURO DE FIANÇA LOCATÍCIA ( {guarantee === "seguro" ? "X" : " "} )
        </h2>

        {clause(4, "OBJETO DA LOCAÇÃO:")}
        <p>01 (um) imóvel situado na {address}, o qual tem a finalidade ESTRITAMENTE {purpose}.</p>

        {clause(5, "VALOR MENSAL DA LOCAÇÃO:")}
        <p><strong>{formatBRL(contract.rent_amount)}</strong> ({currencyToWords(contract.rent_amount)}).</p>
        <p className="doc-sub"><strong>a)</strong> O aluguel mensal é o indicado neste contrato, devendo seu pagamento ser feito até o dia <strong>{contract.due_day}</strong> de cada mês, no endereço do LOCADOR ou de seu representante.</p>
        <p className="doc-sub"><strong>b)</strong> O valor a ser recebido é líquido, sem incidência de imposto de renda.</p>

        {clause(6, "PRAZO DA LOCAÇÃO:")}
        <p className="doc-term">
          <span><strong>INÍCIO:</strong> {formatDateBR(contract.start_date)}</span>
          <span><strong>TÉRMINO:</strong> {contract.end_date ? formatDateBR(contract.end_date) : <span className="doc-blank" />}</span>
        </p>
        <p>Reajuste anual, com base no {index}.</p>

        {clause(7, "TRIBUTOS E DEMAIS ENCARGOS:")}
        <p>Obriga-se o LOCATÁRIO, além do pagamento do aluguel, a satisfazer, por sua conta exclusiva, o consumo de <strong>água, luz e esgoto</strong>, sendo o IPTU por conta do LOCADOR.</p>

        {clause(8, "OBRIGAÇÕES GERAIS:")}
        <p>O LOCATÁRIO declara ter procedido à vistoria do imóvel locado, recebendo-o em perfeito estado, e obriga-se a:</p>
        {OBLIGATIONS.map((text, i) => (
          <p className="doc-sub" key={i}><strong>{String.fromCharCode(97 + i)})</strong> {text}</p>
        ))}

        {clause(9, "DO IMPOSTO PREDIAL:")}
        <p>As partes ajustam que o pagamento do imposto predial do imóvel locado ficará por conta do LOCADOR durante a vigência da locação.</p>

        {clause(10, "RESCISÃO CONTRATUAL:")}
        <p>A infração das obrigações consignadas na cláusula oitava, sem prejuízo de qualquer outra prevista em lei, por parte do LOCATÁRIO, é considerada de natureza grave, acarretando a rescisão contratual, com o consequente despejo e a obrigatoriedade de imediata satisfação dos consectários contratuais legais.</p>
        <p><strong>Parágrafo único:</strong> caso o objeto da locação venha a ser desapropriado pelos Poderes Públicos, ficará o presente contrato suspenso ou rescindido, bem como o LOCADOR exonerado de toda e qualquer responsabilidade decorrente.</p>

        {clause(11, "RENOVAÇÃO:")}
        <p>Obriga-se o LOCATÁRIO a renovar expressamente novo contrato, caso venha a permanecer no imóvel. O novo aluguel, após o vencimento do contrato anterior, será calculado por acordo comum entre as partes.</p>

        {clause(12, "INDENIZAÇÃO E DIREITO DE RETENÇÃO:")}
        <p>Toda e qualquer benfeitoria autorizada pelo LOCADOR, ainda que útil ou necessária, ficará automaticamente incorporada ao imóvel, sem prejuízo do disposto na letra “e” da cláusula oitava deste instrumento, não podendo o LOCATÁRIO pretender qualquer indenização ou ressarcimento, bem como arguir direito de retenção pelas mesmas.</p>

        {clause(13, "VANTAGENS LEGAIS SUPERVENIENTES:")}
        <p>A locação sempre será sujeita ao regime do Código Civil Brasileiro e da Lei nº 8.245/1991, ficando assegurados ao LOCADOR todos os direitos e vantagens conferidos pela legislação que vier a ser promulgada durante a locação.</p>

        {clause(14, "GARANTIAS:")}
        {guaranteeClause}

        {clause(15, "PRAZO PARA OS PAGAMENTOS:")}
        <p>Fica convencionado que os LOCATÁRIOS deverão fazer o pagamento dos aluguéis mensais pontualmente até o dia <strong>{contract.due_day}</strong> de cada mês corrente, ficando esclarecido que estarão sujeitos às penas impostas neste contrato. Após o dia 25 de cada mês seguinte ao vencido, o LOCADOR poderá enviar os recibos de aluguéis e encargos de locação para cobrança através de advogado de sua confiança, respondendo os LOCATÁRIOS também pelos honorários de advogado, mesmo que a cobrança seja realizada extrajudicialmente; no caso de cobrança judicial, pagarão os LOCATÁRIOS também as custas decorrentes.</p>
        <p className="doc-sub"><strong>a)</strong> Em caso de mora no pagamento de aluguéis e encargos previstos no presente contrato, ficarão os LOCATÁRIOS obrigados ao pagamento principal, acrescido de juros de mora de 2% ao mês e correção monetária, na forma da lei, sem prejuízo dos demais acréscimos e penalidades previstas nas cláusulas anteriores.</p>

        {clause(16, "CLÁUSULA PENAL:")}
        <p>O LOCADOR e o LOCATÁRIO obrigam-se a respeitar o presente contrato em todas as cláusulas e condições, incorrendo a parte que infringir qualquer disposição contratual ou legal em multa igual ao valor de dois meses de aluguel, que será sempre paga integralmente, qualquer que seja o tempo contratual decorrido, inclusive se verificada a prorrogação da vigência da locação. O pagamento da multa não obsta a rescisão do contrato pela parte inocente, caso lhe convenha.</p>
        <p className="doc-sub"><strong>a)</strong> Fica estipulado entre as partes contratantes que o valor da cláusula penal será ajustado toda vez que ocorrer alteração do valor do aluguel, ficando sempre respeitada igual proporcionalidade, reajustamento esse que será automático, bem como seu pagamento não exime, no caso de rescisão, a obrigação do pagamento dos aluguéis e dos danos ocasionados no imóvel locado;</p>
        <p className="doc-sub"><strong>b)</strong> As partes contratantes elegem o foro da situação do imóvel, quaisquer que sejam os seus domicílios, para dirimir quaisquer dúvidas ou litígios oriundos do presente contrato.</p>

        <p className="doc-closing">E, por estarem justos e contratados, assinam o presente instrumento em 2 (duas) vias de igual teor, na presença da testemunha abaixo.</p>
        <p className="doc-date">{signCity || <span className="doc-blank" />}, {longDateBR(today)}.</p>

        <div className="signatures">
          <div className="signature-line"><strong>LOCADOR</strong><small>{locadorNome ?? ""}</small><small>{ownerIsCompany ? "CNPJ" : "CPF"}: {formatCpfCnpj(owner?.document) || "____________________"}</small></div>
          <div className="signature-line"><strong>LOCATÁRIO</strong><small>{locatarioNome}</small><small>CPF: {formatCpfCnpj(locatario.document) || "____________________"}</small></div>
          <div className="signature-line"><strong>TESTEMUNHA</strong><small>Nome:</small><small>CPF:</small></div>
        </div>
      </article>
    </main>
  );
}
