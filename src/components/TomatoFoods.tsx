import { useId, useRef, useState } from "react";
import {
  Check,
  Coffee,
  Cookie,
  Heart,
  Moon,
  Plus,
  Search,
  Sun,
  X,
} from "lucide-react";
import type { Food } from "../lib/foods";
import type { Category } from "../lib/meals";

interface Props {
  foods: Food[];
  selected: Set<string>;
  onToggle: (id: string) => void;
  onAddCustom: () => void;
  onViewCategory: (category: Category) => void;
}

const categories = [
  { id: "breakfast", label: "Breakfast", Icon: Coffee },
  { id: "lunch", label: "Lunch", Icon: Sun },
  { id: "dinner", label: "Dinner", Icon: Moon },
  { id: "snack", label: "Snacks", Icon: Cookie },
] as const;

export function TomatoFoods({
  foods,
  selected,
  onToggle,
  onAddCustom,
  onViewCategory,
}: Props) {
  const [category, setCategory] = useState<Category>("breakfast");
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const headingId = useId();
  const searching = query.trim().length > 0;
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const shownFoods = foods.filter((food) =>
    searching
      ? `${food.name} ${food.detail} ${food.category}`
          .toLocaleLowerCase()
          .includes(normalizedQuery)
      : food.category === category,
  );
  const selectedCount = foods.filter((food) => selected.has(food.id)).length;
  const activeCategory = categories.find((item) => item.id === category)!;

  function chooseCategory(next: Category) {
    setCategory(next);
    setQuery("");
  }

  return (
    <div className="foods-screen">
      <div className="foods-search">
        <Search size={20} strokeWidth={1.9} aria-hidden="true" />
        <input
          ref={input}
          type="search"
          value={query}
          aria-label="Search your foods"
          placeholder="Find something you love"
          autoComplete="off"
          enterKeyHint="search"
          onChange={(event) => setQuery(event.target.value)}
        />
        {query && (
          <button
            className="foods-search-clear"
            type="button"
            aria-label="Clear food search"
            onClick={() => {
              setQuery("");
              input.current?.focus();
            }}
          >
            <X size={13} strokeWidth={2.8} />
          </button>
        )}
      </div>

      <div
        className="foods-categories"
        role="group"
        aria-label="Food categories"
      >
        {categories.map(({ id, label, Icon }) => (
          <button
            className={`foods-category ${!searching && category === id ? "foods-category-active" : ""}`}
            key={id}
            type="button"
            aria-pressed={!searching && category === id}
            onClick={() => chooseCategory(id)}
          >
            <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="foods-favourite-note">
        <Heart
          className="foods-tiny-heart"
          size={14}
          fill="currentColor"
          aria-hidden="true"
        />
        <span>
          <strong>{selectedCount} favourites</strong> to make choosing easier.
        </span>
      </div>

      <section className="foods-list-section" aria-labelledby={headingId}>
        <div className="foods-list-heading">
          <h2 id={headingId}>
            {searching ? "Search results" : activeCategory.label}
          </h2>
          <span>
            {searching
              ? `${shownFoods.length} found`
              : "Choose your favourites"}
          </span>
        </div>
        {shownFoods.length > 0 ? (
          <div className="foods-list">
            {shownFoods.map((food) => {
              const chosen = selected.has(food.id);
              const FoodIcon = categories.find(
                (item) => item.id === food.category,
              )!.Icon;
              return (
                <button
                  type="button"
                  className={`foods-row ${chosen ? "foods-row-selected" : ""}`}
                  aria-label={`${food.name}, ${chosen ? "favourite" : "not a favourite"}`}
                  aria-pressed={chosen}
                  key={food.id}
                  onClick={() => onToggle(food.id)}
                >
                  <span
                    className={`foods-thumbnail ${!food.image ? "foods-thumbnail-fallback" : ""}`}
                  >
                    {food.image ? (
                      <img
                        src={food.image}
                        alt=""
                        width="54"
                        height="54"
                        loading="lazy"
                      />
                    ) : (
                      <FoodIcon size={23} strokeWidth={1.5} />
                    )}
                  </span>
                  <span className="foods-row-copy">
                    <span className="foods-row-name">{food.name}</span>
                    <span className="foods-row-detail">{food.detail}</span>
                  </span>
                  <span className="foods-selection" aria-hidden="true">
                    {chosen && <Check size={15} strokeWidth={2.7} />}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="foods-empty" role="status">
            <span className="foods-empty-icon">
              <Search size={25} strokeWidth={1.6} />
            </span>
            <h3>A favourite we haven’t met yet.</h3>
            <p>Try another search, or add it to your foods.</p>
            <button type="button" onClick={onAddCustom}>
              Add a custom food <Plus size={15} />
            </button>
          </div>
        )}
      </section>

      <button className="foods-add-custom" type="button" onClick={onAddCustom}>
        <span className="foods-add-icon">
          <Plus size={18} strokeWidth={2} />
        </span>
        <span>Add a custom food</span>
      </button>
      <button
        className="foods-view-plans"
        type="button"
        onClick={() => onViewCategory(category)}
      >
        View planned {activeCategory.label.toLowerCase()}
      </button>
      <p className="foods-footnote">
        The things you love, ready when you need them.
      </p>
    </div>
  );
}
