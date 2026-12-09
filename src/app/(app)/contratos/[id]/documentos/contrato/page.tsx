import type { JSX } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getContract } from "@/app/(app)/contratos/actions";
import { createClient } from "@/lib/supabase/server";
import { formatBRL } from "@/lib/format/currency";
import { formatDateBR } from "@/lib/format/date";
import { currencyToWords } from "@/lib/format/currency-words";
import { PrintButton } from "@/components/documents/print-button";
import "@/components/documents/document-print.css";

type Props = { params: Promise<{ id: string }> };
type Person = { full_name: string; document: string | null; document_data: Record<string,string> | null };
const val = (obj: Record<string,string> | null | undefined, key: string, fallback = "") => obj?.[key]?.trim() || fallback;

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
    const { data } = await supabase.from("property_owners").select("full_name,document,document_data").eq("id", property.property_owner_id).maybeSingle();
    owner = data as Person | null;
  }
  const locador = owner;
  const locatario = tenant as Person;
  const od = locador?.document_data;
  const td = locatario.document_data;
  const cd = contract.document_data;
  const address = [property.address_line, property.neighborhood, property.city, property.state, property.postal_code].filter(Boolean).join(", ");
  const guarantee = val(cd, "guarantee_type", "none");
  const guaranteeText = guarantee === "fiador" ? "FIADORES (X)" : guarantee === "caucao" ? "CAUÇÃO (X)" : guarantee === "seguro" ? "SEGURO DE FIANÇA LOCATÍCIA (X)" : "SEM GARANTIA LOCATÍCIA INFORMADA";
  const city = val(cd, "city", property.city ? `${property.city}-${property.state ?? ""}` : "São Benedito-CE");
  return <main className="min-h-screen bg-slate-100 p-4 sm:p-8">
    <div className="document-toolbar mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3"><p className="text-sm text-slate-700">Contrato preenchido com os dados cadastrados. Confira antes de assinar.</p><PrintButton /></div>
    <article className="document-page">
      <h1>CONTRATO DE LOCAÇÃO</h1>
      <h2>I) LOCADOR:</h2>
      <p>{locador?.full_name ?? "[NOME DO LOCADOR NÃO CADASTRADO]"}, {val(od,"nationality","brasileiro")}, {val(od,"marital_status")}, {val(od,"profession")}, portador do RG: {val(od,"rg","[RG NÃO INFORMADO]")}, CPF: {locador?.document ?? "[CPF NÃO INFORMADO]"}, residente na {val(od,"address","[ENDEREÇO NÃO INFORMADO]")}.</p>
      <h2>II) LOCATÁRIO(S):</h2>
      <p>{locatario.full_name}, {val(td,"nationality","brasileiro")}, inscrito no CPF: {locatario.document ?? "[CPF NÃO INFORMADO]"}, com data de nascimento dia {val(td,"birth_date") ? formatDateBR(val(td,"birth_date")) : "[NÃO INFORMADA]"}, natural de {val(td,"birthplace","[NÃO INFORMADA]")}.</p>
      <h2>III) FIADORES ( {guarantee === "fiador" ? "X" : " "} ) &nbsp; CAUÇÃO ( {guarantee === "caucao" ? "X" : " "} ) &nbsp; SEGURO DE FIANÇA LOCATÍCIA ( {guarantee === "seguro" ? "X" : " "} )</h2>
      <p>{val(cd,"guarantee_details")}</p>
      <h2>IV) OBJETO DE LOCAÇÃO:</h2>
      <p>01 Imóvel situado na {address || property.title}, o qual tem a finalidade, ESTRITAMENTE {val(cd,"purpose","RESIDENCIAL")}.</p>
      <h2>V) VALOR MENSAL DE LOCAÇÃO:</h2>
      <p>{formatBRL(contract.rent_amount)} ({currencyToWords(contract.rent_amount)}).</p>
      <p>a) O aluguel mensal é o indicado neste contrato, devendo seu pagamento ser feito até o dia {contract.due_day} de cada mês no endereço do LOCADOR ou de seu representante.</p>
      <p>b) O valor a ser recebido é líquido, sem incidência de imposto de renda.</p>
      <h2>VI) PRAZO DE LOCAÇÃO:</h2>
      <p>INÍCIO: {formatDateBR(contract.start_date)} &nbsp;&nbsp; TERMINO: {contract.end_date ? formatDateBR(contract.end_date) : "________________"}</p>
      <p>Reajuste anual, com base no {val(cd,"adjustment_index","IGPM")}.</p>
      <h2>VII) TRIBUTOS E DEMAIS ENCARGOS:</h2>
      <p>Obriga-se o LOCATÁRIO além do pagamento de aluguel a satisfazer: ao pagamento, por sua conta exclusiva do consumo de água, luz e esgoto; sendo o IPTU por conta do LOCADOR.</p>
      <h2>VIII) OBRIGAÇÕES GERAIS:</h2>
      <p>O LOCATÁRIO declara ter procedido a vistoria do imóvel locado recebendo-o em perfeito estado e obrigando-se a:</p>
      <p>a) manter o objeto da locação no mais perfeito estado de conservação e limpeza, para assim o restituir ao LOCADOR, quando finda ou rescindida a locação, correndo por sua conta exclusiva as despesas necessárias para esse fim, notadamente, as que se referem à conservação de pinturas, portas comuns, fechaduras, trincos, puxadores, vitrais e vidraças, lustres, instalações elétricas, torneiras, aparelhos sanitários e quaisquer outras, inclusive obrigando-se a pintá-lo novamente em sua desocupação, com tintas e cores iguais as existentes; tudo de acordo com o laudo de vistoria, assinado e anexado a este contrato, fazendo parte integrante do mesmo;</p>
      <p>b) não fazer instalação, adaptação, obra ou benfeitoria, inclusive colocação de luminosos, placas letreiros e cartazes sem prévia autorização, por escrito, do LOCADOR;____________________________________.</p>
      <p>c) não transferir este contrato, não sublocar, não ceder ou emprestar, sob qualquer pretexto e de igual forma alterar a destinação da locação, não constituindo o decurso do tempo, por si só, na demora do LOCADOR reprimir a infração, assentimento à mesma; ________________________________.</p>
      <p>d) encaminhar ao LOCADOR todas as notificações, avisos ou intimações dos poderes públicos que forem entregues no imóvel, sob pena de responder pelas multas, correção monetária e penalidades decorrentes do atraso no pagamento ou satisfação no cumprimento de determinações por aqueles poderes;________________________________.</p>
      <p>e) no caso de qualquer obra, reforma ou adaptação, devidamente autorizada pelo LOCADOR, repor por ocasião da entrega efetiva das chaves do imóvel locado, seu estado primitivo, não podendo exigir qualquer indenização;__________________________________.</p>
      <p>f) facultar ao LOCADOR ou ao seu representante legal examinar ou vistoriar o imóvel sempre que for para tanto solicitado, bem como no caso do imóvel ser colocado à venda, permitir que interessados o visitem;______________________________.</p>
      <p>g) na entrega do prédio, verificando-se infração pelo LOCATÁRIO de quaisquer das cláusulas que se compõe este contrato, e que o prédio necessite de algum conserto ou reparo, ficará o mesmo LOCATÁRIO, pagando o aluguel, enquanto o imóvel permanecer impossibilitado de locação;___________________________.</p>
      <p>h) o contrato de locação passa a vigorar a partir do momento da celebração e autenticação do presente contrato, e encerra-se com a efetiva entrega das chaves do imóvel ao Escritório de Advocacia Dr. Carlos Henrique Carvalho, localizado na Rua Deputado Vicente Ribeiro, nº 478, onde receberá documento de recibo de entrega de chaves.________________________________.</p>
      <p>i) as contas de energia, de água e esgoto deverão ser de titularidade do locatário deste contrato, não permitindo assim a titularidade de um terceiro (nem mesmo o fiador)____________________________________.</p>
      <p>j) o locador ou seu representante, poderão recusar-se a receber as chaves do imóvel caso o locatário não tenha apresentado o pedido de corte e quitado as contas de água e esgoto, e energia, continuando assim vigente o contrato de locação enquanto não quitada as referidas obrigações._______________________________.</p>
      <p>k) findo o contrato, o LOCADOR mandará fazer uma vistoria no prédio locado, a fim de verificar se o mesmo se acha nas condições em que foi recebido, pelo LOCATÁRIO._________________________.</p>
      <h2>IX) DO IMPOSTO PREDIAL:</h2><p>As partes ajustam que o pagamento do imposto predial do imóvel locado, ficará por conta do locador durante a vigência da locação.</p>
      <h2>X) RESCISÃO CONTRATUAL:</h2><p>A infração das obrigações consignadas na cláusula oitava, sem prejuízo de qualquer outra prevista por lei, por parte do locatário, é considerada como de natureza grave, acarretando a rescisão contratual, com o conseqüente despejo e obrigatoriedade de imediata satisfação dos consectários contratuais legais;</p>
      <p>Parágafo Único: caso o objeto da locação vier a ser desapropriado pelos Poderes Públicos, ficará o presente contrato suspenso ou rescindido, bem como o locador, exonerado de todas e quaisquer responsabilidade decorrente.</p>
      <h2>XI) RENOVAÇÃO:</h2><p>obriga-se o locatário a renovar expressamente novo contrato, caso vier a permanecer no imóvel. O novo aluguel, após o vencimento do contrato anterior será calculado por acordo comum entre as partes.____________________________.</p>
      <h2>XII) INDENIZAÇÃO E DIREITO DE RETENÇÃO:</h2><p>Toda e qualquer benfeitoria autorizada pelo locador, ainda que útil ou necessária, ficará automaticamente incorporada ao imóvel, sem prejuízo do disposto na letra “e” da cláusula oitava deste instrumento, não podendo o locatário pretender qualquer indenização ou ressarcimento, bem como argüir direito de retenção pelas mesmas._______________________________________.</p>
      <h2>XIII) VANTAGENS LEGAIS SUPERVENIENTES:</h2><p>A locação sempre será sujeita ao Regime do Código Civil Brasileiro e Lei nº8.245/1991, ficando assegurado ao locador todos os direitos e vantagens conferidas pela legislação que vier a ser promulgada durante a locação.</p>
      <h2>XIV) GARANTIAS:</h2><p>em garantia ao fiel cumprimento de cada uma das obrigações assumidas neste contrato, e, especialmente do pagamento dos aluguéis, assinam o presente instrumento, na qualidade de fiadores, anteriormente qualificados, e principais pagadores do locatário, obrigando-se solidariamente com este no cumprimento das cláusulas e condições desta avença e renunciando, expressamente, ao disposto no artigo 1.491 do Código Civil, sendo que tal responsabilidade, perdurará até a entrega efetiva das chaves do imóvel, inclusive ocorrendo a hipótese prevista no parágrafo único da cláusula décima, e, é extensiva a toda e qualquer modificação na locação resultante da aplicação do texto legal, ou acordo entre as partes:</p>
      <p>a) Os fiadores declaram expressamente, reconhecer que sua responsabilidade perdurará até a entrega das chaves, renunciando, desta parte, a faculdade contida no artigo 1.500 do Código Civil;</p>
      <p>b) No caso de morte, falência ou insolvência dos fiadores, obriga-se o locatário, a dar substituto idôneo, a crivo do locador dentro de 30 dias sob pena de incorrer em grave infração contratual com conseqüente despejo.</p>
      <h2>XV) PRAZO PARA OS PAGAMENTOS:</h2><p>Fica convencionado que os locatários deverão fazer os pagamentos dos aluguéis mensais pontualmente até o dia 1º de cada mês corrente ficando esclarecido que, estarão sujeitos às penas impostas neste contrato. Após o dia 25 de cada mês seguinte ao vencido, o locador poderá enviar os recibos de aluguéis e encargos de locação para cobrança através de advogado de sua confiança respondendo os locatários também pelos honorários de advogado mesmo que a cobrança seja realizada extra-judicialmente; no caso de cobrança judicial, pagarão os locatários também as custas decorrentes:</p>
      <p>a) Em caso de mora no pagamento de aluguéis e encargos previstos no presente contrato, ficarão os locatários obrigados, ao pagamento principal, acrescido de juros de mora de 2% ao mês e correção monetária, na forma da lei, sem prejuízo dos demais acréscimos e penalidades previstas nas cláusulas anteriores.</p>
      <h2>XVI) CLÁUSULA PENAL:</h2><p>o Locador e o Locatário obrigando-se a respeitar o presente contrato em todas as cláusulas e condições, incorrendo a parte que infringir qualquer disposição contratual ou legal na multa igual ao valor de dois meses de aluguel, que será sempre paga integralmente, qualquer que seja o tempo contratual decorrido, inclusive se verificada a prorrogação da vigência da locação. O pagamento da multa não obsta a rescisão do contrato pela parte inocente caso lhe convier;</p>
      <p>a) Fica estipulado entre as partes contratantes que o valor da cláusula penal será ajustada toda vez que ocorrer alteração do valor do aluguel, ficando sempre respeitada igual proporcionalidade, reajustamento esse que será automático, bem como seu pagamento não exime, no caso de rescisão, e obrigação do pagamento dos aluguéis e danos ocasionados no imóvel locado;</p>
      <p>b) As partes contratantes elegem o foro da situação do imóvel, quaisquer que sejam os seus domicílios, para dirimir quaisquer dúvidas ou litígio oriundo do presente contrato.</p>
      <p>E por estarem justos e contratados, assinam o presente instrumento em 2 vias de igual teor, na presença de testemunhas igualmente abaixo.</p>
      <p style={{textAlign:"center",marginTop:24}}>{city} {formatDateBR(new Date().toISOString().slice(0,10))}.</p>
      <div className="signatures"><div className="signature-line">LOCADOR</div><div className="signature-line">LOCATÁRIO</div><div className="signature-line">TESTEMUNHA</div></div>
    </article>
  </main>;
}
