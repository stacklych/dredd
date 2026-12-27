import {
  ExpectedResponse,
  FieldValidationResult,
  RealResponse,
  ValidationError,
} from './types.js';

// Headers whose *value* gavel@9.1.5 enforces (via a JSON Schema `enum`). Every
// other expected header is checked for presence only — a value mismatch on, say,
// `location` or `etag` passes. These are the content-negotiation headers.
const VALUE_ENFORCED_HEADERS = new Set(['content-type', 'accept']);

interface MediaType {
  essence: string;
  parameters: Record<string, string>;
}

// Splits a media type such as `application/json; charset="UTF-8"` into its
// lower-cased `type/subtype` and its parameters (names lower-cased, quotes
// removed). Parameter values are compared case-insensitively, as RFC 9110
// requires for `charset` and most registered parameters.
function parseMediaType(value: string): MediaType {
  const [essence, ...parts] = `${value}`.split(';');
  const parameters: Record<string, string> = {};
  parts.forEach((part) => {
    const index = part.indexOf('=');
    if (index === -1) {
      return;
    }
    const name = part.slice(0, index).trim().toLowerCase();
    const raw = part.slice(index + 1).trim();
    parameters[name] = raw.replace(/^"(.*)"$/, '$1').toLowerCase();
  });
  return { essence: essence.trim().toLowerCase(), parameters };
}

// The expected `type/subtype` may be a media type range, which OpenAPI allows
// as a `content` key: `*/*` matches any media type and `type/*` any subtype of
// `type`.
function essenceMatches(expected: string, actual: string): boolean {
  if (expected === '*/*') {
    return true;
  }
  if (expected.endsWith('/*')) {
    return actual.startsWith(expected.slice(0, -1));
  }
  return expected === actual;
}

// A real media type matches the expected one when `type/subtype` is the same
// (or falls in the expected range) and it carries every parameter the
// description names, with the same value. Parameters the description does not
// name (typically `charset=utf-8`, which Express and Fastify add by default)
// are allowed.
function mediaTypeMatches(expectedValue: string, actualValue: string): boolean {
  const expected = parseMediaType(expectedValue);
  const actual = parseMediaType(actualValue);
  if (!essenceMatches(expected.essence, actual.essence)) {
    return false;
  }
  return Object.keys(expected.parameters).every(
    (name) => actual.parameters[name] === expected.parameters[name],
  );
}

function lowerKeyMap(
  headers: Record<string, string> = {},
): Record<string, string> {
  return Object.keys(headers).reduce<Record<string, string>>((acc, key) => {
    acc[key.toLowerCase()] = headers[key];
    return acc;
  }, {});
}

// Validates expected response headers against the real response, reproducing
// gavel's HeadersJsonExample validator:
//
//   - header keys are matched case-insensitively;
//   - every expected header must be present (else "Missing required property");
//   - for `content-type`/`accept`, the media type must match (else "No enum
//     match for: \"<actual>\""): same type/subtype, case-insensitively (or
//     within an expected range such as `*/*`), and every parameter the
//     description names; extra real parameters such as
//     `charset` are allowed (gavel required an exact match here);
//   - extra real headers are allowed.
export default function validateHeaders(
  expected: ExpectedResponse,
  real: RealResponse,
): FieldValidationResult {
  const expectedHeaders = expected.headers || {};
  const realByLowerKey = lowerKeyMap(real.headers);
  const errors: ValidationError[] = [];

  Object.keys(expectedHeaders).forEach((rawKey) => {
    const key = rawKey.toLowerCase();
    const location = { pointer: `/${key}`, property: [key] };

    if (!Object.prototype.hasOwnProperty.call(realByLowerKey, key)) {
      errors.push({
        message: `At '/${key}' Missing required property: ${key}`,
        location,
      });
      return;
    }

    if (VALUE_ENFORCED_HEADERS.has(key)) {
      const actualValue = realByLowerKey[key];
      const expectedValue = expectedHeaders[rawKey];
      if (!mediaTypeMatches(expectedValue, actualValue)) {
        errors.push({
          message: `At '/${key}' No enum match for: "${actualValue}"`,
          location,
        });
      }
    }
  });

  return {
    valid: errors.length === 0,
    kind: 'json',
    values: { expected: expectedHeaders, actual: real.headers || {} },
    errors,
  };
}
