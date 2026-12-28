import { goodCode } from "@/lib/food";
import { answer, gate } from "@/lib/who";

/** Looks a barcode up in Open Food Facts: free, with no key, and nothing about the person is sent. */
export async function GET(req: Request) {
  const { stop } = await gate(req);
  if (stop) return stop;
  const code = new URL(req.url).searchParams.get("c") ?? "";
  if (!goodCode(code)) return answer(400);
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=product_name,brands,serving_quantity,nutriments`, { headers: { "User-Agent": "TrainingLog/1.0" }, signal: AbortSignal.timeout(10_000), next: { revalidate: 86_400 } });
    if (res.status === 404) return answer(404);
    if (!res.ok) return answer(502);
    const p = (await res.json())?.product, n = p?.nutriments ?? {}, x = (k: string) => (Number.isFinite(+n[k]) ? Math.max(0, +n[k]) : 0), kcal = x("energy-kcal_100g") || x("energy_100g") / 4.184;
    if (!p || !kcal) return answer(404);
    const name = [String(p.brands ?? "").split(",")[0].trim(), String(p.product_name ?? "").trim()].filter(Boolean).join(" ").slice(0, 100) || "Something from a packet";
    return answer(200, { name, serving: Math.min(1000, Math.max(5, Math.round(+p.serving_quantity || 100))), per: { kcal, p: x("proteins_100g"), c: x("carbohydrates_100g"), f: x("fat_100g") } });
  } catch { return answer(502); }
}
