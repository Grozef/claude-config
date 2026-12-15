# Good and Bad Tests

## Good Tests

**Integration-style**: Test through real interfaces, not mocks of internal parts.

```typescript
// GOOD: Tests observable behavior
test("user can checkout with valid cart", async () => {
  const cart = createCart();
  cart.add(product);
  const result = await checkout(cart, paymentMethod);
  expect(result.status).toBe("confirmed");
});
```

Characteristics:

- Tests behavior users/callers care about
- Uses public API only
- Survives internal refactors
- Describes WHAT, not HOW
- One logical assertion per test

## Bad Tests

**Implementation-detail tests**: Coupled to internal structure.

```typescript
// BAD: Tests implementation details
test("checkout calls paymentService.process", async () => {
  const mockPayment = jest.mock(paymentService);
  await checkout(cart, payment);
  expect(mockPayment.process).toHaveBeenCalledWith(cart.total);
});
```

Red flags:

- Mocking internal collaborators
- Testing private methods
- Asserting on call counts/order
- Test breaks when refactoring without behavior change
- Test name describes HOW not WHAT
- Verifying through external means instead of interface

```typescript
// BAD: Bypasses interface to verify
test("createUser saves to database", async () => {
  await createUser({ name: "Alice" });
  const row = await db.query("SELECT * FROM users WHERE name = ?", ["Alice"]);
  expect(row).toBeDefined();
});

// GOOD: Verifies through interface
test("createUser makes user retrievable", async () => {
  const user = await createUser({ name: "Alice" });
  const retrieved = await getUser(user.id);
  expect(retrieved.name).toBe("Alice");
});
```

**Tautological tests**: Expected value restates the implementation, so the test passes by construction.

```typescript
// BAD: Expected value is recomputed the way the code computes it
test("calculateTotal sums line items", () => {
  const items = [{ price: 10 }, { price: 5 }];
  const expected = items.reduce((sum, i) => sum + i.price, 0);
  expect(calculateTotal(items)).toBe(expected);
});

// GOOD: Expected value is an independent, known literal
test("calculateTotal sums line items", () => {
  expect(calculateTotal([{ price: 10 }, { price: 5 }])).toBe(15);
});
```

## Hygiene

Rules learned from a project whose suite passed while several tests proved nothing (Seoul Kimchi audit, 2026-12-15):

- **No fixed wait, except to prove an absence.** Wait for the event you assert (an element, a response, a value). A bounded wait is legitimate only when the assertion is "nothing happens": comment it as such, and keep it short.
- **Read a negative assertion after the event that would have produced it.** "No call to /orders" read right after the page renders passes even if the call leaves 100 ms later. Wait for the request with a timeout that must expire (`expect(page.waitForRequest(pred, { timeout })).rejects.toThrow()`), or for a later observable step.
- **Playwright's `networkidle` fires once per document.** After the first idle, `waitForLoadState('networkidle')` returns at once, even if a request starts later: it is not a way to "wait for the network" in the middle of a test.
- **A measurement over an empty selection must fail.** A helper that returns "nothing too small" when its selector found nothing (or only hidden elements) passes without measuring: return a failure marker when zero elements were measured.
- **An assertion on an initial value proves nothing.** `toHaveText('')` on a live region is true before anything happens: observe after the action that would have filled it.
- **Mocks are copied from the producer, not guessed.** Shape fixtures from the code that produces the data (resource, serializer, controller), with every field it returns, and make the mock answer what the request sent (a test that sends 290 must not get 300 back).
- **Fallbacks in assertions hide failures.** `expect(Math.abs(value ?? 1)).toBe(1)` passes when `value` is null and when its sign is wrong: assert the exact expected value.
- **Clean up in `finally`.** Spawned processes, pipes and temp files are released even when the test fails, or the next tests inherit them.
- **One name, one proof.** The test name states what is proven; if it promises two cases and covers one, split it or rename it. No duplicate test of the same rule in two files.
