/**
 * CRM v1 automation catalogue — 77 IDs for AU1.
 */
import {
  buildAutomationCatalogue77,
  EXPECTED_CATALOGUE_COUNT,
} from "./crmAutomationCatalog77.js";

export const CRM_AUTOMATION_CATALOGUE = buildAutomationCatalogue77();

if (CRM_AUTOMATION_CATALOGUE.length !== EXPECTED_CATALOGUE_COUNT) {
  throw new Error(
    `CRM automation catalogue must have ${EXPECTED_CATALOGUE_COUNT} entries, got ${CRM_AUTOMATION_CATALOGUE.length}`,
  );
}