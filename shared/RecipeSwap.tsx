import { useState } from "react";
import { Check } from "lucide-react";
import { matchingRecipes } from "./kitchen";
import type { MealCategory, RecipeMatch } from "./kitchen";
import { KitchenSheet, RecipeStatus } from "./KitchenScreen";

/** The same local catalogue and ingredient checks power both app surfaces. */
export function RecipeSwap({
  category,
  availableIds,
  currentName,
  requireAvailable = false,
  onClose,
  onSave,
}: {
  category: MealCategory;
  availableIds: ReadonlySet<string>;
  currentName?: string;
  requireAvailable?: boolean;
  onClose: () => void;
  onSave: (choice: RecipeMatch) => void;
}) {
  const choices = matchingRecipes(category, availableIds);
  const [selected, setSelected] = useState(
    () =>
      choices.find(
        (choice) => choice.recipe.name !== currentName && choice.canPrepare,
      )?.recipe.id ??
      choices.find((choice) => choice.recipe.name !== currentName)?.recipe.id ??
      "",
  );
  // Re-match on every render so an inventory update in another tab is respected.
  const choice = choices.find((item) => item.recipe.id === selected);
  return (
    <KitchenSheet
      title={`Swap ${category === "snack" ? "snack" : category}`}
      onClose={onClose}
    >
      <p className="kitchen-caption">
        Choose from your kitchen. Any essential ingredients still needed are
        listed.
      </p>
      <div
        className="kitchen-recipe-options"
        role="radiogroup"
        aria-label="Meal options"
      >
        {choices.map((match) => (
          <label
            className={`kitchen-recipe-option ${selected === match.recipe.id ? "is-selected" : ""}`}
            key={match.recipe.id}
          >
            <input
              type="radio"
              name="recipe-choice"
              value={match.recipe.id}
              checked={selected === match.recipe.id}
              onChange={() => setSelected(match.recipe.id)}
            />
            <span className="kitchen-recipe-copy">
              <strong>{match.recipe.name}</strong>
              <RecipeStatus match={match} />
              <small>{match.recipe.description}</small>
            </span>
            <span className="kitchen-selection" aria-hidden="true">
              {selected === match.recipe.id && <Check size={15} />}
            </span>
          </label>
        ))}
      </div>
      {requireAvailable && choice && !choice.canPrepare && (
        <p className="kitchen-caption" role="status">
          Add the missing ingredients to your kitchen before swapping this saved
          meal.
        </p>
      )}
      <button
        className="preview-primary kitchen-save"
        disabled={!choice || (requireAvailable && !choice.canPrepare)}
        onClick={() => choice && onSave(choice)}
      >
        {choice && !choice.canPrepare ? "Use as an idea" : "This sounds good"}
      </button>
    </KitchenSheet>
  );
}
