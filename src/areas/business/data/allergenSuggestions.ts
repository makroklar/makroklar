import type { ALLERGENS } from './dashboardModel';

// Allergen-Vorschläge für die LMIV-Freigabe (Issue #26).
// BLS liefert keine Allergenangaben; deshalb werden die 14 Hauptallergene über Schlüsselwörter
// in den Zutatennamen erkannt. Das ist nur ein Vorschlag: Das Restaurant prüft und bestätigt
// jede Angabe selbst und bleibt dafür verantwortlich.

type AllergenCode = (typeof ALLERGENS)[number]['code'];

interface Rule {
  match: RegExp;
  /** Ausnahmen, die das Schlüsselwort enthalten, aber das Allergen nicht (z. B. „eifrei“, „Kokosmilch“) */
  except?: RegExp;
}

const rules: Record<AllergenCode, Rule> = {
  gluten: {
    match: /weizen|dinkel|roggen|gerste|hafer|grünkern|kamut|emmer|einkorn|teigwaren|nudel|spaghetti|pasta|lasagne|mehl|brot|brötchen|semmel|toast|baguette|paniert|panade|couscous|bulgur|grieß|seitan|pizzateig|blätterteig|hefeteig|mürbeteig|croutons|zwieback|keks|kuchen|bier|malz/,
    except: /reisnudel|glasnudel|(?:reis|mais|hirse|braunhirse|kartoffel|kichererbsen|erbsen|linsen|kastanien|soja|mandel) ?mehl|buchweizen|lupinen|reisbrot|glutenfrei|hafermilch|pfeilwurzel/,
  },
  crustaceans: { match: /garnele|krabbe|shrimp|hummer|languste|krebs|scampi|gambas|krustentier/ },
  eggs: {
    match: /(^|[\s,(\-/])ei($|[\s,)\-/])|eier|hühnerei|eigelb|eiweiß|eiklar|mayonnaise|mayo\b|aioli|baiser/,
    except: /eifrei|ohne ei/,
  },
  fish: { match: /fisch|lachs|thunfisch|kabeljau|forelle|hering|sardelle|anchovi|sardine|makrele|seelachs|dorsch|scholle|zander|pangasius|karpfen|barsch|heilbutt|rotbarsch|surimi/ },
  peanuts: { match: /erdnuss|erdnüsse/ },
  soy: { match: /soja|tofu|miso|edamame|tempeh/ },
  milk: {
    match: /milch|käse|sahne|butter|joghurt|jogurt|quark|skyr|mozzarella|feta|parmesan|gouda|emmentaler|ricotta|mascarpone|schmand|crème fraîche|creme fraiche|kefir|molke|buttermilch|kondensmilch|ghee|bechamel|béchamel/,
    except: /kokosmilch|mandelmilch|hafermilch|sojamilch|reismilch|erdnussbutter|leberkäse|milchfrei|laktosefrei pflanz/,
  },
  nuts: {
    match: /mandel|haselnuss|walnuss|cashew|pekannuss|paranuss|pistazie|macadamia|nuss|nüsse|nougat|marzipan/,
    except: /erdnuss|erdnüsse|muskatnuss|kokosnuss|kokos/,
  },
  celery: { match: /sellerie/ },
  mustard: { match: /senf/ },
  sesame: { match: /sesam|tahin|tahini/ },
  sulphites: {
    match: /(^|[\s,(\-/])wein($|[\s,)\-/])|rotwein|weißwein|sekt|sulfit|balsamico|trockenobst|getrocknete aprikose/,
    except: /weintraube|weinbeere/,
  },
  lupin: { match: /lupine/ },
  molluscs: {
    match: /muschel|tintenfisch|kalmar|calamar|oktopus|krake|auster|schnecke|sepia/,
    except: /schneckennudel/,
  },
};

export interface IngredientName {
  name: string;
}

/** Allergene, die die Zutaten vermutlich enthalten, je Code mit den Zutaten, aus denen der Vorschlag stammt. */
export function suggestAllergens(
  ingredients: readonly IngredientName[],
  bases: readonly { name: string; ingredients: readonly IngredientName[] }[] = [],
): Map<AllergenCode, string[]> {
  const sources = [
    ...ingredients.map(entry => ({ name: entry.name, label: entry.name })),
    ...bases.flatMap(basis => basis.ingredients.map(entry => ({ name: entry.name, label: `${entry.name} (${basis.name})` }))),
  ];
  const result = new Map<AllergenCode, string[]>();
  for (const [code, rule] of Object.entries(rules) as [AllergenCode, Rule][]) {
    const from = sources.filter(source => {
      const text = source.name.toLocaleLowerCase('de-DE');
      return rule.match.test(text) && !rule.except?.test(text);
    }).map(source => source.label);
    if (from.length) result.set(code, [...new Set(from)]);
  }
  return result;
}
