import { shopsOf } from "./build.js";

// Books and comics.

const shop = shopsOf("books");

export default [
  shop("wook.pt", "Wook", "https://www.wook.pt/", { visitOnly: true, dropQuery: true,
    lookThere: (words) => `https://www.wook.pt/pesquisa?keyword=${encodeURIComponent(words)}`, // an ISBN opens the page of the book
  }),
  shop("bertrand.pt", "Bertrand", "https://www.bertrand.pt/", {
    list: { map: "https://www.bertrand.pt/sitemaps.xml", files: /\/sitemap1\//, only: /\/livro\//, sells: ["books"] },
  }),
  shop("almedina.net", "Almedina", "https://www.almedina.net/"),
  shop("leyaonline.com", "LeYa", "https://www.leyaonline.com/pt/"),
  shop("presenca.pt", "Presença", "https://www.presenca.pt/", {
    list: { map: "https://www.presenca.pt/sitemap.xml", files: /pt\/sitemap_products/, only: /pt\/products\//, sells: ["books"] },
  }),
  shop("penguinlivros.pt", "Penguin Livros", "https://penguinlivros.pt/", {
    list: { map: "https://penguinlivros.pt/sitemap_index.xml", files: /\/product-sitemap/, only: /\/livro\//, sells: ["books"] },
  }),
  shop("planetadelivros.pt", "Planeta", "https://www.planetadelivros.pt/", { visitOnly: true, dropQuery: true }),
  shop("relogiodagua.pt", "Relógio D'Água", "https://www.relogiodagua.pt/", {
    list: { map: "https://www.relogiodagua.pt/sitemap_index.xml", files: /\/product-sitemap/, only: /\/produto\//, sells: ["books"] },
  }),
  shop("gradiva.pt", "Gradiva", "https://www.gradiva.pt/", {
    list: { map: "https://www.gradiva.pt/sitemap_index.xml", files: /\/product-sitemap/, only: /\/produto\//, sells: ["books"] },
  }),
  shop("saidadeemergencia.com", "Saída de Emergência", "https://www.saidadeemergencia.com/", {
    list: { map: "https://www.saidadeemergencia.com/sitemap_index.xml", files: /\/product-sitemap/, only: /\/produto\//, sells: ["books"] },
  }),
  shop("antigona.pt", "Antígona", "https://antigona.pt/", {
    reader: "microdata",
    list: { map: "https://antigona.pt/sitemap.xml", files: /sitemap_products/, only: /\/products\//, sells: ["books"] },
  }),
  shop("almadoslivros.pt", "Alma dos Livros", "https://almadoslivros.pt/", {
    list: { map: "https://almadoslivros.pt/sitemap.xml", files: /sitemap_products/, only: /\/products\//, sells: ["books"] },
  }),
  shop("bookcover.pt", "Book Cover", "https://bookcover.pt/", {
    list: { map: "https://bookcover.pt/product-sitemap.xml", only: /\/product\//, sells: ["books"] },
  }),
  shop("livroshorizonte.pt", "Livros Horizonte", "https://www.livroshorizonte.pt/", {
    list: { map: "https://www.livroshorizonte.pt/product-sitemap.xml", only: /\/produto\//, sells: ["books"] },
  }),
  shop("livrariasnob.pt", "Livraria Snob", "https://www.livrariasnob.pt/", {
    list: { map: "https://www.livrariasnob.pt/sitemap.xml", files: /\/products_/, only: /\/product\//, sells: ["books"] },
  }),
  shop("kingpinbooks.com", "Kingpin Books", "https://kingpinbooks.com/", {
    list: { map: "https://kingpinbooks.com/sitemap.xml", files: /com\/sitemap_products/, only: /com\/products\//, sells: ["books", "toys"] },
  }),
  shop("mundofantasma.com", "Mundo Fantasma", "https://mundofantasma.com/"),
  shop("bdmania.pt", "BdMania", "https://www.bdmania.pt/", {
    list: { map: "https://www.bdmania.pt/sitemap_index.xml", files: /\/product-sitemap/, only: /\/product\//, sells: ["books"] },
  }),
  shop("casadellibro.com", "Casa del Libro", "https://www.casadellibro.com/"),
  shop("kobo.com", "Kobo (ebooks)", "https://www.kobo.com/pt/pt", { reader: "kobo", dropQuery: true }),
];
