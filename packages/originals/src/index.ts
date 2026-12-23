import type { Original } from "@outcraft/core";
import { paperFold } from "./paper-fold";
import { clothBanner } from "./cloth-banner";
import { shatter } from "./shatter";
import { inkBleedType } from "./ink-bleed-type";
import { pageFlythrough } from "./page-flythrough";
import { agenticBuild } from "./agentic-build";
import { spiralGallery } from "./spiral-gallery";
import { liquidCursorReveal } from "./liquid-cursor-reveal";
import { thermalLens } from "./thermal-lens";
import { liquidDistortion } from "./liquid-distortion";
import { warpedGrid } from "./warped-grid";
import { dotMatrixReveal } from "./dot-matrix-reveal";
import { elasticType } from "./elastic-type";
import { ferrofluid } from "./ferrofluid";
import { fluidCanvas } from "./fluid-canvas";
import { opticalGlass } from "./optical-glass";
import { particleMorph } from "./particle-morph";
import { portalTransition } from "./portal-transition";

export { elasticType, ferrofluid, fluidCanvas, opticalGlass, particleMorph, portalTransition, dotMatrixReveal, warpedGrid, liquidDistortion, thermalLens, liquidCursorReveal, spiralGallery, agenticBuild, pageFlythrough, inkBleedType, shatter, clothBanner, paperFold };

/** Every flagship Original, in showcase order. */
export const originals: readonly Original<any>[] = [particleMorph, fluidCanvas, opticalGlass, elasticType, portalTransition, ferrofluid, dotMatrixReveal, warpedGrid, liquidDistortion, thermalLens, liquidCursorReveal, spiralGallery, agenticBuild, pageFlythrough, inkBleedType, shatter, clothBanner, paperFold];

export const getOriginal = (slug: string) => originals.find(o => o.slug === slug);
