import { NextResponse } from "next/server";

import { buildReport, isReportKey, reportToCsv } from "@/lib/data/reports";
import { resolvePeriod } from "@/lib/period";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request): Promise<NextResponse> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const params = new URL(request.url).searchParams;
  const tipo = params.get("tipo") ?? undefined;
  if (!isReportKey(tipo)) {
    return NextResponse.json({ error: "Relatório inválido." }, { status: 400 });
  }

  const period = resolvePeriod(params.get("periodo") ?? undefined, params.get("de") ?? undefined, params.get("ate") ?? undefined);
  const report = await buildReport(tipo, period);
  if (report.error) {
    return NextResponse.json({ error: report.error }, { status: 500 });
  }

  const filename = `rentcontrol-${tipo}-${period.from}_${period.to}.csv`;
  return new NextResponse(reportToCsv(report), {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
