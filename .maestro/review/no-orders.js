// Review builds only: answers the two calls that create orders inside the app, so
// the screens after them can be checked without placing anything on the server.
const fs = require('fs');

function fake(file, name, answer) {
  const start = `export async function ${name}(payload) {`;
  const code = fs.readFileSync(file, 'utf8');
  if (code.split(start).length !== 2) throw new Error(`${name} not found in ${file}`);
  fs.writeFileSync(file, code.replace(start, () => `${start}\n  return ${answer};`));
}

fake('src/api/orders.js', 'placeOrder', '{ status: 200, id: null }');
fake('src/api/subscription.js', 'createSubscription', '{ id: 0 }');
