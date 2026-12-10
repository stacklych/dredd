const hooks = require('hooks');

// Turns the documented 404 on and makes the request ask for a missing item.
hooks.before('/items/{id} > GET > 404 > application/json', (transaction) => {
  transaction.skip = false;
  transaction.fullPath = transaction.fullPath.replace(
    '/items/1',
    '/items/missing',
  );
});
