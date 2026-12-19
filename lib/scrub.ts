/**
 * Deterministic PII scrubber for lab report text.
 * Removes names, phone numbers, emails, addresses/PIN/ZIPs, Aadhaar-style
 * 12-digit numbers, DOB/Age values, and patient/UHID/MRN/lab IDs before
 * any text is sent to an LLM.
 */
export function scrubText(text: string): string {
  if (!text || typeof text !== "string") return "";

  let scrubbed = text;

  // 1. Email addresses
  scrubbed = scrubbed.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    "[REDACTED]"
  );

  // 2. Aadhaar-style 12-digit numbers (e.g., 1234 5678 9012 or 1234-5678-9012 or 123456789012)
  scrubbed = scrubbed.replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "[REDACTED]");

  // 3. Phone numbers (Indian +91/0/10-digit starting 6-9, and international formats)
  scrubbed = scrubbed.replace(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,5}\)?[\s.-]?)?\b[6-9]\d{9}\b/g,
    "[REDACTED]"
  );
  scrubbed = scrubbed.replace(
    /\+\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/g,
    "[REDACTED]"
  );
  scrubbed = scrubbed.replace(
    /\b(Phone|Ph|Mob|Mobile|Tel|Contact)\s*[:\-]?\s*[+\d()\s.-]{7,20}/gi,
    "$1: [REDACTED]"
  );

  // 4. Person names after labels (Name, Patient, Pt, Mr/Mrs/Ms/Dr, Referred by)
  scrubbed = scrubbed.replace(
    /\b((?:Patient|Pt\.?)\s*Name|Name|Patient|Pt\.?|Referred\s+by|Ref\.?\s*By|Consultant)\s*[:\-]\s*([^\r\n,|]+)/gi,
    "$1: [REDACTED]"
  );
  scrubbed = scrubbed.replace(
    /\b(Mr\.?|Mrs\.?|Ms\.?|Miss|Dr\.?)\s+[A-Z][a-zA-Z.'-]+(?:\s+[A-Z][a-zA-Z.'-]+){0,3}/g,
    "[REDACTED]"
  );

  // 5. DOB / Age labels
  scrubbed = scrubbed.replace(
    /\b(D\.?O\.?B\.?|Date\s+of\s+Birth|Birth\s*Date|Age\s*\/\s*Sex|Age\s*\/\s*Gender|Age)\s*[:\-]?\s*([^\r\n,|]+)/gi,
    "$1: [REDACTED]"
  );

  // 6. Patient / UHID / MRN / Lab ID / Sample ID / Accession numbers
  scrubbed = scrubbed.replace(
    /\b(UHID|MRN|Patient\s*ID|Pt\.?\s*ID|Lab\s*ID|Sample\s*ID|Reg\.?\s*No\.?|Accession\s*(?:No\.?|ID)|Visit\s*ID|Bill\s*No\.?)\s*[:\-#]?\s*[A-Za-z0-9/_-]{3,30}/gi,
    "$1: [REDACTED]"
  );

  // 7. Street addresses and PIN / ZIP codes
  scrubbed = scrubbed.replace(
    /\b(Address|Addr\.?|Residence|Location)\s*[:\-]\s*([^\r\n]+)/gi,
    "$1: [REDACTED]"
  );
  scrubbed = scrubbed.replace(
    /\b(PIN|Pincode|PIN\s*Code|ZIP|Zip\s*Code|Postal\s*Code)\s*[:\-]?\s*\d{5,6}(?:-\d{4})?\b/gi,
    "$1: [REDACTED]"
  );
  // Standalone Indian 6-digit PIN codes preceded by comma/space and a city/state word
  scrubbed = scrubbed.replace(/,\s*[A-Za-z\s]{2,25}-\s*\d{6}\b/g, ", [REDACTED]");

  return scrubbed;
}
