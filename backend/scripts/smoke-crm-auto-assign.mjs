import { normalizeCrmAutoAssignConfig } from "../src/crmAutoAssignConfig.js";
import { resolveAgentMaxLeads } from "../src/crmAgentCapacity.js";

const config = normalizeCrmAutoAssignConfig(null);
console.assert(config.enabled === true, "default enabled");
console.assert(config.defaultMaxActiveLeads === 25, "default max 25");
console.assert(config.applyOn.includes("inquiry_ingest"), "inquiry_ingest");

const max = resolveAgentMaxLeads({ maxActiveLeads: null }, config);
console.assert(max === null, "null max is unlimited");

const maxDefault = resolveAgentMaxLeads({}, config);
console.assert(maxDefault === 25, "unset uses global default");

console.log("crm auto-assign smoke ok");
