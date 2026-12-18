import test from 'node:test';
import assert from 'node:assert/strict';
import { readCompareLink, resolveCompareLink, compareLinkParams } from '../lib/compare-link.mjs';

test('compare links round-trip both implementations and phone width', () => {
  const component = 'one/accordion';
  const state = { against: 'three/accordion', phone: true };
  const params = new URLSearchParams({ component, ...compareLinkParams(component, state) });
  assert.deepEqual(readCompareLink(new URLSearchParams(params.toString())), state);
  assert.deepEqual(resolveCompareLink(state, [{ id: 'two/accordion' }, { id: state.against }]), state);
});

test('legacy links and stale, unrelated alternatives safely fall back', () => {
  assert.equal(readCompareLink(new URLSearchParams('component=one%2Faccordion')), null);
  assert.equal(readCompareLink(new URLSearchParams('view=compare')), null);
  assert.deepEqual(resolveCompareLink({ against: 'two/button', phone: true }, [{ id: 'two/accordion' }]), { against: 'two/accordion', phone: true });
  assert.equal(resolveCompareLink({ against: 'two/button' }, []), null);
  assert.deepEqual(compareLinkParams('', { against: 'two/accordion', phone: true }), { view: '', against: '', width: '' });
});
