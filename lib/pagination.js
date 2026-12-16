export function pageBounds(count, pageSize, requested) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  const number = Number(requested);
  const page = Number.isSafeInteger(number) ? Math.min(pages, Math.max(1, number)) : 1;
  return { page, pages, offset: (page - 1) * pageSize };
}

export function pageNumbers(page, pages) {
  const numbers = [1];
  const start = Math.max(2, Math.min(page - 1, pages - 3));
  for (let n = start; n <= Math.min(start + 2, pages - 1); n++) numbers.push(n);
  if (pages > 1) numbers.push(pages);
  return numbers;
}

export function sizeKey({ grams, sizeUnit }) {
  return sizeUnit === "ML" ? grams + "ml" : grams;
}

export function catalogPageUrl(page, size, category, sort = "") {
  const params = new URLSearchParams();
  if (category) params.set("category", category);
  if (size) params.set("size", String(size));
  if (sort) params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  return "/products/" + (params.size ? "?" + params : "");
}

export function productPage(products, size, requested) {
  const matching = size === null ? products :
    products.filter((product) => product.variants.some((variant) => sizeKey(variant) === size));
  const pageSize = 9;
  const { page, pages, offset } = pageBounds(matching.length, pageSize, requested);
  return { page, pages, rows: matching.slice(offset, offset + pageSize) };
}
