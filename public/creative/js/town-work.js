// Builds the town in a worker, so that the page can go on meanwhile. All its modules are named here: they load side by side.
import "./town-kit.js";
import "./town-plan.js";
import "./town-print.js";
import "./town-house.js";
import "./town-street.js";
import "./town-shore.js";
import { build } from "./town-build.js";

// Only the release worker has a precomputed layout. The main-thread fallback stays dynamic.
const town = build(import.meta.townLayout); postMessage(town, [town.v, town.i]);
