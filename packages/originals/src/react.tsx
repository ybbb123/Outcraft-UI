"use client";
import { createOriginalComponent } from "@outcraft/react";
import { elasticType } from "./elastic-type";
import { ferrofluid } from "./ferrofluid";
import { fluidCanvas } from "./fluid-canvas";
import { opticalGlass } from "./optical-glass";
import { particleMorph } from "./particle-morph";
import { portalTransition } from "./portal-transition";

export const ParticleMorph = createOriginalComponent(particleMorph);
export const FluidCanvas = createOriginalComponent(fluidCanvas);
export const OpticalGlass = createOriginalComponent(opticalGlass);
export const ElasticType = createOriginalComponent(elasticType);
export const PortalTransition = createOriginalComponent(portalTransition);
export const Ferrofluid = createOriginalComponent(ferrofluid);
