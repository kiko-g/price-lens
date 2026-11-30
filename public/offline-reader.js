import { readCatalog } from "./offline-store.js"
// This reader also runs on a cold offline launch, independently of Next and React.
const localeCookie = document.cookie.match(/(?:^|;\s*)NEXT_LOCALE=(en|pt)(?:;|$)/)?.[1]
const en = localeCookie
  ? localeCookie === "en"
  : navigator.languages.find((tag) => /^(en|pt)\b/i.test(tag))?.startsWith("en")
const locale = en ? "en-GB" : "pt-PT"
document.documentElement.lang = locale
const strings = en
  ? {
      title: "Saved prices",
      intro: "See the last copy of products you viewed on this device. In-store prices may have changed.",
      label: "Filter by product, brand or shop",
      retry: "Return to the app",
      tryPage: "Retry this page",
      empty: "Browse the catalog while connected to save prices here.",
      none: "No saved products match.",
      viewed: "Saved",
      unavailable: "Price unavailable",
    }
  : {
      title: "Preços guardados",
      intro: "Consulta a última cópia dos produtos que viste neste dispositivo. O preço em loja pode ter mudado.",
      label: "Filtrar por produto, marca ou loja",
      retry: "Voltar à aplicação",
      tryPage: "Tentar abrir esta página novamente",
      empty: "Explora o catálogo com ligação à internet para guardar preços aqui.",
      none: "Nenhum produto guardado corresponde à pesquisa.",
      viewed: "Guardado em",
      unavailable: "Preço indisponível",
    }
const byId = (id) => document.getElementById(id)
for (const key of ["title", "intro", "label", "retry"]) byId(key).textContent = strings[key]
document.title = strings.title + " · Lince"
if (!["/offline", "/offline.html"].includes(location.pathname)) {
  byId("retry").href = location.href
  byId("retry").textContent = strings.tryPage
}
const shops = { 1: "Continente", 2: "Auchan", 3: "Pingo Doce" }
const currency = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" })
const date = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" })
function readProducts() {
  try {
    const items = JSON.parse(localStorage.getItem("price-lens:recently-viewed") || "[]")
    return Array.isArray(items)
      ? items.filter((item) => typeof item?.name === "string" && Number.isSafeInteger(item.id)).slice(0, 20)
      : []
  } catch {
    return []
  }
}
let products = readProducts()
const filter = byId("filter")
filter.hidden = byId("label").hidden = products.length === 0
function normalize(text) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase(locale).trim()
}
function render() {
  const term = normalize(filter.value)
  const rows = []
  for (const product of products) {
    const shop = shops[product.origin_id] || ""
    if (!normalize([product.name, product.brand, shop].join(" ")).includes(term)) continue
    const row = document.createElement("li")
    const name = document.createElement("strong")
    name.textContent = product.name
    const price = document.createElement("b")
    price.textContent = Number.isFinite(product.price) ? currency.format(product.price) : strings.unavailable
    const meta = document.createElement("small")
    const time = new Date(product.viewedAt)
    const viewed =
      Number.isFinite(product.viewedAt) && Number.isFinite(time.getTime())
        ? strings.viewed + " " + date.format(time)
        : ""
    meta.textContent = [product.brand, product.pack, shop, viewed].filter(Boolean).join(" · ")
    row.append(name, price, meta)
    rows.push(row)
  }
  byId("products").replaceChildren(...rows)
  byId("status").textContent = products.length === 0 ? strings.empty : rows.length === 0 ? strings.none : ""
}
filter.addEventListener("input", render)
render()

readCatalog()
  .then((catalog) => {
    const latest = new Map()
    for (const item of [...products, ...catalog]) {
      if (typeof item?.name !== "string" || !Number.isSafeInteger(item.id)) continue
      if (!latest.has(item.id) || latest.get(item.id).viewedAt < item.viewedAt) latest.set(item.id, item)
    }
    products = [...latest.values()].sort((a, b) => b.viewedAt - a.viewedAt)
    filter.hidden = byId("label").hidden = products.length === 0
    render()
  })
  .catch((error) => console.warn("[offline] Catalog unavailable", error))
