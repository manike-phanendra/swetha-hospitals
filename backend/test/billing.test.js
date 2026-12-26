import test from 'node:test';
import assert from 'node:assert/strict';
import {
  opFee,
  roomCharges,
  labLines,
  total,
  netPaidPaise,
} from '../rules/billing.js';

const at = (s) => new Date(`${s}+05:30`);
const paid = at('2026-12-25T10:00');
const fee = (d) => opFee(paid, at(d)).feePaise;

test('new patient pays 200', () =>
  assert.equal(opFee(null, paid).feePaise, 20000));

test('same day is free', () => assert.equal(fee('2026-12-25T18:00'), 0));

test('day 20 (13 Jan) is free', () =>
  assert.equal(fee('2027-01-13T23:59'), 0));

test('day 21 (14 Jan) is charged', () =>
  assert.equal(fee('2027-01-14T00:01'), 20000));

test('room: 3 days non-AC', () =>
  assert.equal(
    total(
      roomCharges(
        [{ from: at('2026-12-01T22:00'), bedCode: 'G01', ratePaise: 150000 }],
        at('2026-12-04T09:00')
      )
    ),
    450000
  ));

test('room: same-day discharge is 1 day', () =>
  assert.equal(
    total(
      roomCharges(
        [{ from: at('2026-12-01T08:00'), bedCode: 'G01', ratePaise: 150000 }],
        at('2026-12-01T20:00')
      )
    ),
    150000
  ));

test('room: transfer uses new rate from that day', () =>
  assert.equal(
    total(
      roomCharges(
        [
          { from: at('2026-12-01T08:00'), bedCode: 'G01', ratePaise: 150000 },
          { from: at('2026-12-02T12:00'), bedCode: 'F01', ratePaise: 200000 },
        ],
        at('2026-12-04T09:00')
      )
    ),
    550000
  ));

test('lab: total of selected tests', () =>
  assert.equal(
    total(
      labLines([
        { name: 'CBC', pricePaise: 30000 },
        { name: 'Blood sugar', pricePaise: 10000 },
      ])
    ),
    40000
  ));

test('lab: empty order is rejected', () =>
  assert.throws(() => labLines([])));

test('netPaidPaise subtracts refunds', () =>
  assert.equal(
    netPaidPaise([
      { type: 'PAYMENT', amountPaise: 200000 },
      { type: 'REFUND', amountPaise: 50000 },
    ]),
    150000
  ));
