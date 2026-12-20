import type { Original } from "@outcraft/core";
import { elasticType } from "./elastic-type";
import { ferrofluid } from "./ferrofluid";
import { fluidCanvas } from "./fluid-canvas";
import { opticalGlass } from "./optical-glass";
import { particleMorph } from "./particle-morph";
import { portalTransition } from "./portal-transition";

export { elasticType, ferrofluid, fluidCanvas, opticalGlass, particleMorph, portalTransition };

/** Every flagship Original, in showcase order. */
export const originals: readonly Original<any>[] = [particleMorph, fluidCanvas, opticalGlass, elasticType, portalTransition, ferrofluid];

export const getOriginal = (slug: string) => originals.find(o => o.slug === slug);
