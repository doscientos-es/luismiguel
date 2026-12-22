import { clients, day, products, sizes, stockKey, type State } from "./model";
import { newLine } from "./seed";

export type DraftLine = { id: string; ref: string; size: string; qty: number; evidence: string };
const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
const variant = "(xxl|xl|xs|s|m|l)";
export function orderTextFragments(text: string) {
  return text
    .split(/[\n;]+|\s*[,]?\s+\by\s+(?=\d+\s)|,\s*(?=\d+\s)/i)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function inferOrderClient(text: string) {
  const content = normalize(text);
  const matches = clients.filter(
    (item) => content.includes(normalize(item.name)) || content.includes(normalize(item.contact)),
  );
  return matches.length === 1 ? matches[0].id : "";
}

export function extractOrderLines(message: { text: string }) {
  const lines: DraftLine[] = [];
  const unresolved: string[] = [];
  let inheritedRef = "";
  for (const fragment of orderTextFragments(message.text)) {
    const text = normalize(fragment);
    const matches = products.filter(
      (item) =>
        text.includes(normalize(item.id)) ||
        new RegExp("\\b" + normalize(item.name.split(" ").at(-1)!) + "\\b").test(text),
    );
    if (matches.length > 1) {
      unresolved.push(fragment);
      inheritedRef = "";
      continue;
    }
    const product = matches[0];
    if (product) inheritedRef = product.id;
    const explicitSku = /\b[a-z]{3}-\d{3}\b/.test(text);
    if (explicitSku && !product) {
      unresolved.push(fragment);
      inheritedRef = "";
      continue;
    }
    const input = text.replace(/\b[a-z]{3}-\d{3}\b/g, "");
    const pairs = [
      ...input.matchAll(
        new RegExp("\\b(?:talla\\s+)?" + variant + "(?:\\s*[:=x-]\\s*|\\s+)(\\d+)\\b", "g"),
      ),
    ].map((match) => ({ size: match[1].toUpperCase(), qty: Number(match[2]) }));
    if (!pairs.length) {
      for (const match of input.matchAll(
        new RegExp(
          "\\b(\\d+)\\s+(?:uds?\\.?\\s+(?:de\\s+)?)?(?:talla\\s+)?" + variant + "\\b",
          "g",
        ),
      )) {
        pairs.push({ size: match[2].toUpperCase(), qty: Number(match[1]) });
      }
    }
    if (!pairs.length) {
      const size = input.match(new RegExp("\\btalla\\s+" + variant + "\\b"));
      const qty = input.match(
        /\b(\d+)\s*(?:uds?\.?|unidades|polos?|chaquetas?|pantalones?|camisetas?|sudaderas?)\b/,
      );
      const numbers = input.match(/\b\d+\b/g) ?? [];
      if (size && (qty || numbers.length === 1))
        pairs.push({ size: size[1].toUpperCase(), qty: Number(qty?.[1] ?? numbers[0]) });
    }
    const ref =
      product?.id ||
      (pairs.length && !/\b(pol[oa]s?|chaquetas?|pantalones?|camisetas?|sudaderas?)\b/.test(input)
        ? inheritedRef
        : "");
    if (
      ref &&
      pairs.length &&
      pairs.every((pair) => Number.isSafeInteger(pair.qty) && pair.qty > 0)
    ) {
      for (const pair of pairs)
        lines.push({ id: "L" + (lines.length + 1), ref, ...pair, evidence: fragment });
    } else if (
      product ||
      /\d+\s*(?:unidades|uds?|polos?|chaquetas?|pantalones?|camisetas?|sudaderas?)\b/.test(input) ||
      pairs.length
    ) {
      unresolved.push(fragment);
    }
  }
  return { lines, unresolved };
}

export function projectOrderLines(state: State, rows: DraftLine[]) {
  const stock = { ...state.stock };
  const shortfall: Record<string, number> = {};
  return rows.map((row) => {
    if (
      !products.some((item) => item.id === row.ref) ||
      !sizes.includes(row.size) ||
      !Number.isSafeInteger(row.qty) ||
      row.qty < 1
    )
      return { ...row, line: null, immediate: 0, eta: "" };
    const line = newLine(row.ref, row.size, row.qty, day(7), 0, 0, row.id);
    const key = stockKey(line.ref, line.size, line.color);
    const immediate = Math.min(row.qty, stock[key] ?? 0);
    stock[key] = (stock[key] ?? 0) - immediate;
    const incoming = state.batches
      .filter(
        (item) =>
          item.ref === row.ref &&
          item.phase !== "Finalizada" &&
          (item.mix[row.size] ?? 0) > 0 &&
          item.eta >= day(),
      )
      .sort((a, b) => a.eta.localeCompare(b.eta));
    shortfall[key] = (shortfall[key] ?? 0) + row.qty - immediate;
    let remaining = shortfall[key];
    const coveringBatch = incoming.find((batch) => {
      remaining -= batch.mix[row.size] ?? 0;
      return remaining <= 0;
    });
    const eta = immediate === row.qty ? day() : (coveringBatch?.eta ?? "");
    line.eta = eta;
    return { ...row, line, immediate, eta };
  });
}
