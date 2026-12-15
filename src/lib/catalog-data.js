const slugify = (value) =>
  String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

// [nome, categoria, subcategoria, unidade, preço em centavos, preço promocional, estoque, tags, foto]
const ROWS = [
  // Hortifruti
  ["Banana prata", "hortifruti", "Frutas", "kg", 899, null, 120, "best", "banana"],
  ["Banana nanica", "hortifruti", "Frutas", "kg", 749, 649, 80, "promo", "banana"],
  ["Maçã gala", "hortifruti", "Frutas", "kg", 1190, null, 60, "best", "maca"],
  ["Maçã fuji", "hortifruti", "Frutas", "kg", 1290, null, 45, "", "maca"],
  ["Tomate italiano", "hortifruti", "Legumes", "kg", 849, 699, 90, "promo", "tomate"],
  ["Tomate cereja", "hortifruti", "Legumes", "pacote", 590, null, 40, "", "tomate"],
  ["Alface crespa", "hortifruti", "Verduras", "un", 349, null, 70, "best", "alface"],
  ["Rúcula", "hortifruti", "Verduras", "pacote", 449, null, 35, "", "alface"],
  ["Cenoura", "hortifruti", "Legumes", "kg", 549, null, 100, "", "cenoura"],
  ["Batata inglesa", "hortifruti", "Legumes", "kg", 629, 499, 150, "promo", "raizes"],
  ["Cebola branca", "hortifruti", "Legumes", "kg", 549, null, 110, "", "raizes"],
  ["Laranja pera", "hortifruti", "Frutas", "kg", 549, null, 90, "best", "citricos"],
  ["Limão taiti", "hortifruti", "Frutas", "kg", 799, null, 60, "", "citricos"],
  ["Uva verde sem semente", "hortifruti", "Frutas", "pacote", 1290, 1090, 40, "promo", "uva"],
  ["Mamão papaia", "hortifruti", "Frutas", "un", 890, null, 35, "", "tropical"],
  ["Abacaxi pérola", "hortifruti", "Frutas", "un", 1190, null, 30, "", "tropical"],

  // Açougue
  ["Picanha bovina", "acougue", "Carnes bovinas", "kg", 8990, 7990, 25, "featured promo best", "picanha"],
  ["Alcatra", "acougue", "Carnes bovinas", "kg", 5990, null, 30, "", "picanha"],
  ["Contra-filé", "acougue", "Carnes bovinas", "kg", 5490, null, 28, "best", "picanha"],
  ["Coxão mole", "acougue", "Carnes bovinas", "kg", 4490, null, 32, "", "picanha"],
  ["Carne moída patinho", "acougue", "Carnes bovinas", "kg", 3990, 3590, 40, "promo", "picanha"],
  ["Costela bovina", "acougue", "Carnes bovinas", "kg", 3590, null, 22, "", "picanha"],
  ["Linguiça toscana", "acougue", "Embutidos", "kg", 2490, null, 45, "best", "linguica"],
  ["Linguiça calabresa", "acougue", "Embutidos", "kg", 2290, null, 50, "", "linguica"],
  ["Filé de tilápia", "acougue", "Peixes", "kg", 4590, 3990, 18, "promo", "peixe"],
  ["Salmão em postas", "acougue", "Peixes", "kg", 8990, null, 0, "", "peixe"],
  ["Camarão médio limpo", "acougue", "Peixes", "kg", 7990, null, 10, "", "peixe"],

  // Aves e carnes
  ["Frango inteiro", "aves-e-carnes", "Aves", "kg", 1690, null, 40, "best", "frango"],
  ["Peito de frango", "aves-e-carnes", "Aves", "kg", 2190, 1890, 60, "promo", "frango"],
  ["Coxa e sobrecoxa", "aves-e-carnes", "Aves", "kg", 1490, null, 70, "", "frango"],
  ["Filé de peito em bifes", "aves-e-carnes", "Aves", "kg", 2590, null, 35, "", "frango"],
  ["Asa de frango", "aves-e-carnes", "Aves", "kg", 1790, null, 30, "", "frango"],
  ["Frango caipira", "aves-e-carnes", "Aves", "kg", 3290, null, 14, "", "frango"],
  ["Pernil suíno", "aves-e-carnes", "Carnes suínas", "kg", 2790, null, 25, "", "linguica"],
  ["Costelinha suína", "aves-e-carnes", "Carnes suínas", "kg", 3290, 2890, 20, "promo", "linguica"],
  ["Bacon em fatias", "aves-e-carnes", "Carnes suínas", "pacote", 1890, null, 40, "", "linguica"],
  ["Salsicha de aves", "aves-e-carnes", "Embutidos", "pacote", 1290, null, 55, "", "linguica"],

  // Frios e laticínios
  ["Leite integral 1L", "frios-e-laticinios", "Leites", "l", 549, null, 200, "best", "leite"],
  ["Leite desnatado 1L", "frios-e-laticinios", "Leites", "l", 589, null, 120, "", "leite"],
  ["Leite zero lactose 1L", "frios-e-laticinios", "Leites", "l", 749, 649, 80, "promo", "leite"],
  ["Queijo mussarela fatiado", "frios-e-laticinios", "Queijos", "pacote", 2290, null, 40, "best", "frios"],
  ["Queijo prato", "frios-e-laticinios", "Queijos", "kg", 4990, null, 20, "", "queijo"],
  ["Queijo parmesão ralado", "frios-e-laticinios", "Queijos", "pacote", 1690, null, 35, "", "queijo"],
  ["Presunto cozido fatiado", "frios-e-laticinios", "Frios", "pacote", 1890, 1590, 45, "promo", "frios"],
  ["Mortadela fatiada", "frios-e-laticinios", "Frios", "pacote", 1290, null, 50, "", "frios"],
  ["Iogurte natural", "frios-e-laticinios", "Iogurtes", "un", 449, null, 90, "", "iogurte"],
  ["Iogurte de morango", "frios-e-laticinios", "Iogurtes", "un", 499, 399, 100, "promo best", "iogurte"],
  ["Manteiga com sal", "frios-e-laticinios", "Manteigas", "pacote", 1490, null, 60, "", "manteiga"],
  ["Requeijão cremoso", "frios-e-laticinios", "Frios", "un", 1190, null, 70, "", "manteiga"],
  ["Ovos brancos dúzia", "frios-e-laticinios", "Ovos", "un", 1490, 1290, 80, "promo", "ovos"],
  ["Ovos caipira 10 un", "frios-e-laticinios", "Ovos", "pacote", 1890, null, 40, "", "ovos"],

  // Padaria
  ["Pão francês", "padaria", "Pães", "kg", 1690, null, 60, "best", "pao"],
  ["Pão de forma integral", "padaria", "Pães", "un", 1190, null, 50, "", "pao"],
  ["Pão de queijo congelado", "padaria", "Pães", "pacote", 1890, 1590, 45, "promo", "pao"],
  ["Baguete artesanal", "padaria", "Pães", "un", 990, null, 30, "", "pao"],
  ["Croissant de manteiga", "padaria", "Pães", "un", 890, null, 25, "", "pao"],
  ["Bolo de cenoura com chocolate", "padaria", "Bolos", "un", 2890, null, 15, "featured", "bolo"],
  ["Bolo de chocolate fatia", "padaria", "Bolos", "un", 1190, null, 20, "", "bolo"],
  ["Rosca doce", "padaria", "Bolos", "un", 1490, null, 18, "", "bolo"],
  ["Torta de frango", "padaria", "Salgados", "un", 2290, null, 12, "", "bolo"],
  ["Pão australiano", "padaria", "Pães", "un", 1690, null, 20, "", "pao"],

  // Mercearia
  ["Café torrado e moído 500g", "mercearia", "Café", "pacote", 1890, 1590, 100, "promo best", "cafe"],
  ["Café em cápsulas 10 un", "mercearia", "Café", "pacote", 2490, null, 40, "", "cafe"],
  ["Óleo de soja 900ml", "mercearia", "Óleos", "un", 749, null, 120, "best", "oleo"],
  ["Azeite extra virgem 500ml", "mercearia", "Óleos", "un", 3290, 2790, 50, "promo", "oleo"],
  ["Açúcar refinado 1kg", "mercearia", "Básicos", "pacote", 499, null, 150, "", "cereais"],
  ["Sal refinado 1kg", "mercearia", "Temperos", "pacote", 299, null, 100, "", "temperos"],
  ["Farinha de trigo 1kg", "mercearia", "Básicos", "pacote", 649, null, 90, "", "cereais"],
  ["Farinha de mandioca 500g", "mercearia", "Básicos", "pacote", 749, null, 60, "", "cereais"],
  ["Atum em água 170g", "mercearia", "Enlatados", "un", 899, null, 80, "", "enlatados"],
  ["Milho verde em lata", "mercearia", "Enlatados", "un", 549, null, 90, "", "enlatados"],
  ["Extrato de tomate", "mercearia", "Enlatados", "un", 449, null, 100, "", "enlatados"],
  ["Leite condensado 395g", "mercearia", "Doces", "un", 699, null, 110, "best", "doces"],

  // Arroz, feijão e grãos
  ["Arroz branco 5kg", "arroz-feijao-graos", "Arroz", "pacote", 2790, 2490, 80, "promo best", "arroz"],
  ["Arroz integral 1kg", "arroz-feijao-graos", "Arroz", "pacote", 990, null, 50, "", "arroz"],
  ["Arroz parboilizado 5kg", "arroz-feijao-graos", "Arroz", "pacote", 2590, null, 40, "", "arroz"],
  ["Feijão carioca 1kg", "arroz-feijao-graos", "Feijão", "pacote", 899, 749, 120, "promo best", "feijao"],
  ["Feijão preto 1kg", "arroz-feijao-graos", "Feijão", "pacote", 949, null, 80, "", "feijao"],
  ["Feijão branco 500g", "arroz-feijao-graos", "Feijão", "pacote", 799, null, 40, "", "feijao"],
  ["Lentilha 500g", "arroz-feijao-graos", "Grãos", "pacote", 899, null, 35, "", "feijao"],
  ["Grão-de-bico 500g", "arroz-feijao-graos", "Grãos", "pacote", 999, null, 30, "", "feijao"],
  ["Aveia em flocos 500g", "arroz-feijao-graos", "Cereais", "pacote", 1190, null, 45, "", "cereais"],
  ["Granola tradicional 400g", "arroz-feijao-graos", "Cereais", "pacote", 1690, 1390, 30, "promo", "cereais"],

  // Massas e molhos
  ["Macarrão espaguete 500g", "massas-e-molhos", "Massas", "pacote", 549, null, 120, "best", "macarrao"],
  ["Macarrão parafuso 500g", "massas-e-molhos", "Massas", "pacote", 549, 449, 100, "promo", "macarrao"],
  ["Macarrão penne integral", "massas-e-molhos", "Massas", "pacote", 799, null, 50, "", "macarrao"],
  ["Lasanha pronta congelada", "massas-e-molhos", "Massas", "un", 2290, null, 25, "", "macarrao"],
  ["Molho de tomate tradicional", "massas-e-molhos", "Molhos", "un", 399, null, 130, "best", "molho"],
  ["Molho de tomate com manjericão", "massas-e-molhos", "Molhos", "un", 549, 449, 80, "promo", "molho"],
  ["Molho branco", "massas-e-molhos", "Molhos", "pacote", 649, null, 40, "", "molho"],
  ["Ketchup 400g", "massas-e-molhos", "Molhos", "un", 899, null, 60, "", "molho"],
  ["Maionese 500g", "massas-e-molhos", "Molhos", "un", 999, null, 55, "", "molho"],
  ["Vinagre de álcool 750ml", "massas-e-molhos", "Molhos", "un", 449, null, 45, "", "molho"],

  // Bebidas
  ["Refrigerante cola 2L", "bebidas", "Refrigerantes", "un", 899, 749, 120, "promo best", "refrigerante"],
  ["Refrigerante guaraná 2L", "bebidas", "Refrigerantes", "un", 799, null, 100, "", "refrigerante"],
  ["Refrigerante laranja 2L", "bebidas", "Refrigerantes", "un", 799, null, 80, "", "refrigerante"],
  ["Cerveja pilsen long neck", "bebidas", "Cervejas", "un", 449, null, 200, "best", "cerveja"],
  ["Cerveja lata 350ml", "bebidas", "Cervejas", "un", 329, 279, 240, "promo", "cerveja"],
  ["Cerveja artesanal IPA 500ml", "bebidas", "Cervejas", "un", 1890, null, 40, "", "cerveja"],
  ["Suco de laranja 1L", "bebidas", "Sucos", "l", 899, null, 60, "", "suco"],
  ["Suco de uva integral 1L", "bebidas", "Sucos", "l", 1490, 1190, 40, "promo", "suco"],
  ["Água mineral 1,5L", "bebidas", "Águas", "un", 349, null, 180, "best", "agua"],
  ["Água com gás 500ml", "bebidas", "Águas", "un", 299, null, 120, "", "agua"],
  ["Água de coco 1L", "bebidas", "Águas", "l", 999, null, 50, "", "agua"],
  ["Vinho tinto seco 750ml", "bebidas", "Vinhos", "un", 3990, 2990, 25, "promo", "uva"],
  ["Energético 473ml", "bebidas", "Energéticos", "un", 1190, null, 60, "", "refrigerante"],
  ["Chá gelado pêssego 1,5L", "bebidas", "Refrigerantes", "un", 699, null, 50, "", "suco"],

  // Congelados
  ["Pizza de mussarela congelada", "congelados", "Pizzas", "un", 2290, 1890, 40, "promo best", "pizza"],
  ["Pizza de calabresa congelada", "congelados", "Pizzas", "un", 2490, null, 35, "", "pizza"],
  ["Batata palito congelada", "congelados", "Congelados", "pacote", 1490, null, 60, "", "congelados"],
  ["Ervilha congelada", "congelados", "Congelados", "pacote", 1090, null, 45, "", "congelados"],
  ["Mix de legumes congelados", "congelados", "Congelados", "pacote", 1290, 1090, 50, "promo", "congelados"],
  ["Sorvete de creme 1L", "congelados", "Sorvetes", "un", 1890, null, 40, "", "sorvete"],
  ["Sorvete de chocolate 1L", "congelados", "Sorvetes", "un", 1890, 1590, 45, "promo", "sorvete"],
  ["Picolé de frutas 6 un", "congelados", "Sorvetes", "pacote", 1290, null, 55, "", "sorvete"],
  ["Nuggets de frango", "congelados", "Congelados", "pacote", 1690, null, 35, "", "congelados"],
  ["Açaí congelado 1kg", "congelados", "Congelados", "kg", 2490, null, 20, "", "congelados"],

  // Higiene pessoal
  ["Shampoo 350ml", "higiene-pessoal", "Cabelos", "un", 1690, null, 60, "", "higiene"],
  ["Condicionador 350ml", "higiene-pessoal", "Cabelos", "un", 1790, 1490, 45, "promo", "higiene"],
  ["Sabonete glicerinado 90g", "higiene-pessoal", "Sabonetes", "un", 349, null, 120, "best", "higiene"],
  ["Creme dental 90g", "higiene-pessoal", "Higiene bucal", "un", 549, null, 100, "", "higiene"],
  ["Escova de dentes", "higiene-pessoal", "Higiene bucal", "un", 899, null, 70, "", "higiene"],
  ["Desodorante aerossol", "higiene-pessoal", "Desodorantes", "un", 1490, 1190, 55, "promo", "higiene"],
  ["Papel higiênico 12 rolos", "higiene-pessoal", "Papel", "pacote", 2290, null, 80, "best", "higiene"],
  ["Absorvente 8 un", "higiene-pessoal", "Feminino", "pacote", 899, null, 60, "", "higiene"],
  ["Fralda descartável M 30 un", "higiene-pessoal", "Bebê", "pacote", 4590, 3990, 25, "promo", "higiene"],
  ["Cotonete 75 un", "higiene-pessoal", "Higiene", "pacote", 649, null, 50, "", "higiene"],

  // Limpeza
  ["Detergente 500ml", "limpeza", "Cozinha", "un", 299, null, 150, "best", "limpeza"],
  ["Sabão em pó 1,6kg", "limpeza", "Roupas", "pacote", 1890, 1590, 70, "promo", "limpeza"],
  ["Amaciante 2L", "limpeza", "Roupas", "un", 1490, null, 60, "", "amaciante"],
  ["Desinfetante 1L", "limpeza", "Banheiro", "un", 749, null, 80, "", "limpeza"],
  ["Água sanitária 2L", "limpeza", "Limpeza", "un", 899, null, 90, "", "limpeza"],
  ["Limpador multiuso 500ml", "limpeza", "Limpeza", "un", 899, 699, 55, "promo", "limpeza"],
  ["Sabão em barra 5 un", "limpeza", "Roupas", "pacote", 1190, null, 65, "", "limpeza"],
  ["Esponja multiuso 4 un", "limpeza", "Cozinha", "pacote", 649, null, 100, "", "limpeza"],
  ["Saco de lixo 50L 30 un", "limpeza", "Utilidades", "pacote", 1290, null, 70, "", "limpeza"],
  ["Lustra móveis 300ml", "limpeza", "Limpeza", "un", 1190, null, 35, "", "limpeza"],

  // Mercearia doce
  ["Chocolate ao leite 90g", "mercearia-doce", "Chocolates", "un", 899, 749, 120, "promo best", "chocolate"],
  ["Chocolate meio amargo 90g", "mercearia-doce", "Chocolates", "un", 949, null, 80, "", "chocolate"],
  ["Doce de leite 400g", "mercearia-doce", "Doces", "un", 1290, null, 40, "", "doces"],
  ["Goiabada 500g", "mercearia-doce", "Doces", "un", 990, null, 45, "", "doces"],
  ["Achocolatado em pó 400g", "mercearia-doce", "Achocolatados", "pacote", 1190, null, 75, "", "chocolate"],
  ["Mel silvestre 300g", "mercearia-doce", "Doces", "un", 2290, 1890, 25, "promo", "doces"],
  ["Creme de leite 200g", "mercearia-doce", "Doces", "un", 449, null, 90, "", "doces"],
  ["Gelatina sabor morango", "mercearia-doce", "Sobremesas", "pacote", 299, null, 80, "", "doces"],

  // Biscoitos e snacks
  ["Biscoito cream cracker", "biscoitos-e-snacks", "Biscoitos", "pacote", 449, null, 120, "best", "biscoito"],
  ["Biscoito recheado de chocolate", "biscoitos-e-snacks", "Biscoitos", "pacote", 399, 329, 130, "promo", "biscoito"],
  ["Biscoito de polvilho", "biscoitos-e-snacks", "Biscoitos", "pacote", 649, null, 60, "", "biscoito"],
  ["Batata chips original", "biscoitos-e-snacks", "Salgadinhos", "pacote", 999, null, 80, "best", "snacks"],
  ["Salgadinho de milho", "biscoitos-e-snacks", "Salgadinhos", "pacote", 799, 649, 90, "promo", "snacks"],
  ["Amendoim torrado", "biscoitos-e-snacks", "Salgadinhos", "pacote", 549, null, 70, "", "snacks"],
  ["Castanha de caju 200g", "biscoitos-e-snacks", "Oleaginosas", "pacote", 2490, null, 25, "", "snacks"],
  ["Pipoca de micro-ondas", "biscoitos-e-snacks", "Salgadinhos", "pacote", 699, null, 65, "", "snacks"],
  ["Barrinha de cereal", "biscoitos-e-snacks", "Snacks", "pacote", 899, null, 85, "", "biscoito"],
  ["Torrada integral", "biscoitos-e-snacks", "Biscoitos", "pacote", 649, null, 55, "", "biscoito"],

  // Pet shop
  ["Ração cães adultos 10kg", "pet-shop", "Cães", "pacote", 12990, 10990, 30, "promo best", "pet"],
  ["Ração gatos adultos 3kg", "pet-shop", "Gatos", "pacote", 8990, null, 25, "", "pet"],
  ["Ração filhotes 2,5kg", "pet-shop", "Cães", "pacote", 7490, null, 20, "", "pet"],
  ["Petisco bifinho 500g", "pet-shop", "Petiscos", "pacote", 2990, null, 40, "", "pet"],
  ["Areia sanitária 4kg", "pet-shop", "Gatos", "pacote", 1990, 1690, 35, "promo", "pet"],
  ["Shampoo pet 500ml", "pet-shop", "Higiene", "un", 3490, null, 15, "", "pet"],
];

const DESCRIPTION_BY_CATEGORY = {
  hortifruti: "Selecionado diariamente no hortifruti da loja, com frescor e procedência garantidos.",
  acougue: "Corte do açougue da loja, preparado no dia e embalado com cuidado.",
  "aves-e-carnes": "Resfriado e selecionado pelo nosso açougue, pronto para o preparo.",
  "frios-e-laticinios": "Conservado sob refrigeração, com validade conferida antes da entrega.",
  padaria: "Produzido na padaria da loja, com receita artesanal e ingredientes selecionados.",
  mercearia: "Item essencial da mercearia, com procedência conferida e ótimo custo-benefício.",
  "arroz-feijao-graos": "Grão selecionado, embalado com cuidado para manter o sabor e a textura.",
  "massas-e-molhos": "Prático para o dia a dia, combina com receitas rápidas em família.",
  bebidas: "Gelado e pronto para servir, conservado na temperatura ideal.",
  congelados: "Mantido congelado desde a loja até a sua casa.",
  "higiene-pessoal": "Cuidado diário com qualidade e preço justo.",
  limpeza: "Essencial para a limpeza da casa, com rendimento comprovado.",
  "mercearia-doce": "Doce selecionado para deixar o dia mais gostoso.",
  "biscoitos-e-snacks": "Perfeito para o lanche da tarde ou para receber visitas.",
  "pet-shop": "Escolhido para o bem-estar do seu companheiro.",
};

const MIN_QTY_BY_UNIT = { kg: 0.5, l: 0.5, g: 100, ml: 100, un: 1, pacote: 1 };

export const CATALOG_PRODUCTS = ROWS.map(
  ([name, category, subcategory, unit, price, promo, stock, tags, image], index) => {
    const tagList = tags ? tags.split(" ") : [];
    return {
      id: `demo-${index + 1}`,
      name,
      slug: slugify(name),
      category,
      subcategory,
      unit,
      step: MIN_QTY_BY_UNIT[unit] || 1,
      min_qty: MIN_QTY_BY_UNIT[unit] || 1,
      price_cents: price,
      promo_price_cents: promo,
      stock,
      active: true,
      featured: tagList.includes("featured"),
      best_seller: tagList.includes("best"),
      is_promo: Boolean(promo),
      image_key: image,
      image_url: "",
      description: `${name}. ${DESCRIPTION_BY_CATEGORY[category] || ""}`,
      brand: "",
    };
  },
);

export const getCatalogProduct = (slug) => CATALOG_PRODUCTS.find((item) => item.slug === slug);

export { slugify };