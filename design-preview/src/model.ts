export type FoodCategory = "breakfast" | "lunch" | "dinner" | "snacks";
export interface Food {
  id: string;
  name: string;
  detail: string;
  category: FoodCategory;
  image?: string;
}
export type MainCategory = Exclude<FoodCategory, "snacks">;
export const categoryLabels: Record<FoodCategory, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snacks: "Snacks",
};
export const initialFoods: Food[] = [
  {
    id: "avocado-toast",
    name: "Avocado & eggs on toast",
    detail: "A bright start to your day",
    category: "breakfast",
    image: "/food/avocado-toast.jpg",
  },
  {
    id: "berry-oats",
    name: "Berry overnight oats",
    detail: "Creamy oats, a handful of berries",
    category: "breakfast",
    image: "/food/berry-oats.jpg",
  },
  {
    id: "pancakes",
    name: "Sunday pancakes",
    detail: "Fluffy pancakes with fresh fruit",
    category: "breakfast",
    image: "/food/pancakes.jpg",
  },
  {
    id: "yoghurt",
    name: "Yoghurt & granola",
    detail: "Crunchy, creamy, easy",
    category: "breakfast",
  },
  {
    id: "jollof",
    name: "Chicken & avocado rice bowl",
    detail: "An everyday favourite",
    category: "lunch",
    image: "/food/rice-chicken.jpg",
  },
  {
    id: "grain-bowl",
    name: "Chickpea & quinoa bowl",
    detail: "Good things, all in one bowl",
    category: "lunch",
    image: "/food/grain-bowl.jpg",
  },
  {
    id: "wrap",
    name: "Chicken & avocado wrap",
    detail: "Fresh, filling, fuss-free",
    category: "lunch",
  },
  {
    id: "pasta",
    name: "Tomato & basil pasta",
    detail: "A little comfort on a plate",
    category: "dinner",
    image: "/food/tomato-pasta.jpg",
  },
  {
    id: "salmon",
    name: "Salmon & roasted greens",
    detail: "A lovely way to end the day",
    category: "dinner",
    image: "/food/salmon.jpg",
  },
  {
    id: "stir-fry",
    name: "Ginger vegetable stir-fry",
    detail: "Colourful, simple, satisfying",
    category: "dinner",
  },
  {
    id: "apple",
    name: "Apple & peanut butter",
    detail: "For the in-between moments",
    category: "snacks",
  },
  {
    id: "nuts",
    name: "A handful of mixed nuts",
    detail: "A small something good",
    category: "snacks",
  },
];
export const initialFavourites = new Set([
  "avocado-toast",
  "berry-oats",
  "jollof",
  "grain-bowl",
  "pasta",
  "salmon",
]);
export const mainCategories: MainCategory[] = ["breakfast", "lunch", "dinner"];
export function dateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function shiftDay(date: Date, offset: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + offset);
  return copy;
}
export function mondayOf(date: Date) {
  return shiftDay(date, -((date.getDay() + 6) % 7));
}
export const formatDate = (date: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en", options).format(date);
