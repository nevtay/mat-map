// jsdom lacks TextEncoder/TextDecoder; borrow Node's before any test file loads.
const { TextDecoder, TextEncoder } = require('util');

if (typeof globalThis.TextEncoder === 'undefined') {
  Object.assign(globalThis, { TextEncoder, TextDecoder });
}
