import type { ComponentType } from "react";
import { ServerActivity } from "./Activity";
import { ServerNotifications } from "../../notifications";
import { ServerHistory } from "./History";
import { ServerSettings } from "./Settings";
import { ServerEarn } from "./Earn";
import { ServerColours } from "./Colours";
import { ServerSupport } from "./Support";

export const SERVER_ACCOUNT: Record<string, ComponentType> = { notifications: ServerNotifications, s07: ServerActivity, s39: ServerHistory, s47: ServerSettings, s44: ServerEarn, s42: ServerColours, s48: ServerSupport };
