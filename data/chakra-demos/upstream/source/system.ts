import { createSystem, defaultConfig, defineConfig } from "@chakra-ui/react";
import { navigationMenuSlotRecipe } from "./theme/recipes/navigation-menu";
import { tourSlotRecipe } from "./theme/recipes/tour";
export default createSystem(defaultConfig, defineConfig({theme:{slotRecipes:{navigationMenu:navigationMenuSlotRecipe,tour:tourSlotRecipe}}}));
