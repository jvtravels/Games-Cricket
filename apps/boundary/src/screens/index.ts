import type { ComponentType } from "react";
import { SCREENS as squad } from "./squad";
import { SCREENS as market } from "./market";
import { SCREENS as match } from "./match";
import { Welcome } from "./auth";
export const OVERRIDES: Record<string, ComponentType> = { ...squad, ...market, ...match, s01: Welcome };
