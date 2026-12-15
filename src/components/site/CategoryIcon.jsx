import {
  Beef,
  Candy,
  Carrot,
  Cookie,
  Croissant,
  Drumstick,
  Milk,
  PawPrint,
  ShoppingBasket,
  Snowflake,
  Sparkles,
  SprayCan,
  Utensils,
  Wheat,
  Wine,
} from "lucide-react";

const ICONS = {
  carrot: Carrot,
  beef: Beef,
  drumstick: Drumstick,
  milk: Milk,
  croissant: Croissant,
  "shopping-basket": ShoppingBasket,
  wheat: Wheat,
  utensils: Utensils,
  wine: Wine,
  snowflake: Snowflake,
  sparkles: Sparkles,
  "spray-can": SprayCan,
  candy: Candy,
  cookie: Cookie,
  "paw-print": PawPrint,
};

export function CategoryIcon({ name, className = "h-5 w-5" }) {
  const Icon = ICONS[name] || ShoppingBasket;
  return <Icon className={className} strokeWidth={1.6} aria-hidden="true" />;
}