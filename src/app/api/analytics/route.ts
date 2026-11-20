import { NextResponse } from "next/server";
import { buildAnalytics } from "@/lib/analytics";
import { listEntries } from "@/lib/store";
import { searchSchema } from "@/lib/validation";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = searchSchema.safeParse({
    from: searchParams.get("from") ?? undefined,
    to: searchParams.get("to") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid range" },
      { status: 400 },
    );
  }

  let entries = await listEntries();
  const { from, to } = parsed.data;
  if (from) entries = entries.filter((e) => e.date >= from);
  if (to) entries = entries.filter((e) => e.date <= to);

  return NextResponse.json({ analytics: buildAnalytics(entries) });
}
