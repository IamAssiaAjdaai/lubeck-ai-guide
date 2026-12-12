import { readFileSync } from "node:fs";
import { parse } from "dotenv";
import { getLegalOperator } from "../src/lib/legal";

// Optional owner-managed env file. Never print identity values or serialize it.
const file = process.argv[2];
const operator = getLegalOperator(file ? parse(readFileSync(file)) : process.env);
if (!operator.isConfigured || !operator.publicationApproved) {
  console.error(`Legal launch blocked. Missing or incomplete: ${[...operator.missingRequiredFields, ...(!operator.publicationApproved ? ["explicit publication approval"] : [])].join(", ")}.`);
  process.exitCode = 1;
} else {
  if (!operator.phone) {
    console.warn("Warning: CITYWALK_LEGAL_PHONE is not set. The imprint shows email only; § 5 DDG expects a second fast contact channel.");
  }
  console.log("Legal configuration is structurally complete. Owner/legal review of identity, address and disclosures is still required.");
}
